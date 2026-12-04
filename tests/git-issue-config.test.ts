import { afterAll, describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  DEFAULT_ISSUE_CONFIG,
  DEFAULT_ISSUE_SECTIONS,
  parseIssueConfig,
  resolveIssueProfile,
} from "../packages/feature-git/src/model/issue/config"
import {
  addIssueClonePath,
  loadIssueConfig,
  saveIssueConfig,
  updateIssueConfig,
} from "../packages/feature-git/src/storage/issue/config"

const temporaryDirectory = mkdtempSync(join(tmpdir(), "tuiminal-git-issue-config-"))
const configPath = join(temporaryDirectory, "nested", "git-issues.yaml")

afterAll(() => rmSync(temporaryDirectory, { recursive: true, force: true }))

describe("Issue configuration", () => {
  test("starts with personal and all/open/closed selectors", () => {
    expect(resolveIssueProfile(DEFAULT_ISSUE_CONFIG).sections).toEqual([...DEFAULT_ISSUE_SECTIONS])
    expect(DEFAULT_ISSUE_SECTIONS).toEqual([
      { id: "mine", title: "My Issues", query: "is:open author:@me" },
      { id: "all", title: "All", query: "archived:false" },
      { id: "open", title: "Open", query: "is:open" },
      { id: "closed", title: "Closed", query: "is:closed" },
    ])
  })

  test("migrates only untouched previous default selector sets", () => {
    const previous = parseIssueConfig({
      version: 1,
      profiles: {
        "/project/previous": {
          repositories: [],
          sections: [{ id: "mine", title: "My Issues", query: "is:open author:@me" }],
        },
      },
    })
    expect(previous.sections).toEqual([...DEFAULT_ISSUE_SECTIONS])

    const legacy = parseIssueConfig({
      version: 1,
      profiles: {
        "/project/legacy": {
          repositories: [],
          sections: [
            { id: "created", title: "Criadas por mim", query: "is:open author:@me" },
            { id: "assigned", title: "Atribuídas a mim", query: "is:open assignee:@me" },
            { id: "involved", title: "Estou envolvido", query: "is:open involves:@me" },
            { id: "mentioned", title: "Mencionaram-me", query: "is:open mentions:@me" },
          ],
        },
      },
    })
    expect(legacy.sections).toEqual([...DEFAULT_ISSUE_SECTIONS])

    const customized = parseIssueConfig({
      version: 1,
      profiles: {
        "/project/custom": {
          repositories: [],
          sections: [
            { id: "created", title: "Created by me", query: "is:open author:@me" },
            { id: "assigned", title: "Atribuídas a mim", query: "is:open assignee:@me" },
            { id: "involved", title: "Estou envolvido", query: "is:open involves:@me" },
            { id: "mentioned", title: "Mencionaram-me", query: "is:open mentions:@me" },
          ],
        },
      },
    })
    expect(customized.sections).toEqual([
      { id: "created", title: "Created by me", query: "is:open author:@me" },
      { id: "assigned", title: "Atribuídas a mim", query: "is:open assignee:@me" },
      { id: "involved", title: "Estou envolvido", query: "is:open involves:@me" },
      { id: "mentioned", title: "Mencionaram-me", query: "is:open mentions:@me" },
    ])
  })

  test("uses safe defaults for unknown schema versions", () => {
    expect(parseIssueConfig({ version: 99 })).toEqual(DEFAULT_ISSUE_CONFIG)
  })

  test("normalizes section options, limits and repository filters", () => {
    const config = parseIssueConfig({
      version: 1,
      defaults: {
        host: "github.enterprise.test",
        pageSize: 1000,
        refreshSeconds: 1,
      },
      profiles: {
        "/project/a": {
          repositories: ["team/api", "team/api", "invalid"],
          sections: [
            {
              id: "created",
              title: "Created",
              query: "is:open author:@me",
              columns: ["title", "comments", "title", "invalid"],
              sort: "number-asc",
              limit: 250,
            },
            { id: "created", title: "Duplicate", query: "is:open" },
          ],
        },
      },
    })
    expect(config.defaults).toMatchObject({
      host: "github.enterprise.test",
      pageSize: 100,
      refreshSeconds: 30,
    })
    expect(config.scope?.repositories).toEqual(["team/api"])
    expect(config.sections).toEqual([
      {
        id: "created",
        title: "Created",
        query: "is:open author:@me",
        columns: ["title", "comments"],
        sort: "number-asc",
        limit: 100,
      },
    ])
    expect(resolveIssueProfile(config).repositories).toEqual(["team/api"])
  })

  test("writes atomically with private permissions and preserves the global settings", () => {
    const config = structuredClone(DEFAULT_ISSUE_CONFIG)
    config.scope = { host: "github.com", repositories: ["team/api"] }
    config.sections = [{ id: "created", title: "Created", query: "is:open author:@me" }]
    saveIssueConfig(config, configPath)
    expect(statSync(configPath).mode & 0o777).toBe(0o600)
    expect(loadIssueConfig(configPath)).toEqual({ config, error: null })
  })

  test("reports invalid YAML without rewriting the original", () => {
    const invalidPath = join(temporaryDirectory, "invalid.yaml")
    const source = "version: [not closed"
    writeFileSync(invalidPath, source)
    const result = loadIssueConfig(invalidPath)
    expect(result.config).toEqual(DEFAULT_ISSUE_CONFIG)
    expect(result.error).toContain("Could not read")
    expect(readFileSync(invalidPath, "utf8")).toBe(source)
  })

  test("saves sections without pinning the launch repository", () => {
    const isolatedPath = join(temporaryDirectory, "sections.yaml")
    const sections = [{ id: "bugs", title: "Bugs", query: "label:bug" }]
    updateIssueConfig((config) => {
      config.sections = sections
    }, isolatedPath)
    const { config } = loadIssueConfig(isolatedPath)
    expect(config.scope).toBeNull()
    expect(
      resolveIssueProfile(config, { host: "github.com", repository: "team/api" }),
    ).toMatchObject({ sections, repositories: ["team/api"] })
    expect(
      resolveIssueProfile(config, { host: "github.com", repository: "team/web" }),
    ).toMatchObject({ sections, repositories: ["team/web"] })
  })

  test("stores canonical checkout clones by host and repository", () => {
    const isolatedPath = join(temporaryDirectory, "clones", "git-issues.yaml")
    addIssueClonePath({
      host: "github.com",
      repository: "team/api",
      clonePath: temporaryDirectory,
      path: isolatedPath,
    })
    expect(loadIssueConfig(isolatedPath).config.repoPaths["github.com/team/api"]).toEqual([
      realpathSync(temporaryDirectory),
    ])
  })
})
