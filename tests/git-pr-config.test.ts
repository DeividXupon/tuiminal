import { afterAll, describe, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  DEFAULT_PULL_REQUEST_CONFIG,
  DEFAULT_PULL_REQUEST_SECTIONS,
  parsePullRequestConfig,
  resolvePullRequestProfile,
} from "../packages/feature-git/src/model/pr/config"
import {
  loadPullRequestConfig,
  savePullRequestConfig,
  updatePullRequestConfig,
} from "../packages/feature-git/src/storage/pr/config"

const temporaryDirectory = mkdtempSync(join(tmpdir(), "tuiminal-git-pr-config-"))
const configPath = join(temporaryDirectory, "nested", "git-pr.yaml")

afterAll(() => rmSync(temporaryDirectory, { recursive: true, force: true }))

describe("Pull request configuration", () => {
  test("starts with personal and all/open/closed selectors", () => {
    expect(resolvePullRequestProfile(DEFAULT_PULL_REQUEST_CONFIG).sections).toEqual([
      ...DEFAULT_PULL_REQUEST_SECTIONS,
    ])
    expect(DEFAULT_PULL_REQUEST_SECTIONS).toEqual([
      { id: "mine", title: "My PRs", query: "is:open author:@me" },
      { id: "review", title: "Review requested", query: "is:open review-requested:@me" },
      { id: "all", title: "All", query: "archived:false" },
      { id: "open", title: "Open", query: "is:open" },
      { id: "closed", title: "Closed", query: "is:closed" },
    ])
  })

  test("migrates only untouched previous default selector sets", () => {
    const previous = parsePullRequestConfig({
      version: 1,
      profiles: {
        "/project/previous": {
          repositories: [],
          sections: [
            { id: "mine", title: "My PRs", query: "is:open author:@me" },
            { id: "review", title: "Review requested", query: "is:open review-requested:@me" },
          ],
        },
      },
    })
    expect(previous.sections).toEqual([...DEFAULT_PULL_REQUEST_SECTIONS])

    const legacy = parsePullRequestConfig({
      version: 1,
      profiles: {
        "/project/legacy": {
          repositories: [],
          sections: [
            { id: "mine", title: "Meus PRs", query: "is:open author:@me" },
            {
              id: "review",
              title: "Aguardando minha revisão",
              query: "is:open review-requested:@me",
            },
            { id: "assigned", title: "Atribuídos a mim", query: "is:open assignee:@me" },
            { id: "failing", title: "CI falhando", query: "is:open status:failure" },
          ],
        },
      },
    })
    expect(legacy.sections).toEqual([...DEFAULT_PULL_REQUEST_SECTIONS])

    const customized = parsePullRequestConfig({
      version: 1,
      profiles: {
        "/project/custom": {
          repositories: [],
          sections: [
            { id: "mine", title: "Created by me", query: "is:open author:@me" },
            {
              id: "review",
              title: "Aguardando minha revisão",
              query: "is:open review-requested:@me",
            },
            { id: "assigned", title: "Atribuídos a mim", query: "is:open assignee:@me" },
            { id: "failing", title: "CI falhando", query: "is:open status:failure" },
          ],
        },
      },
    })
    expect(customized.sections).toEqual([
      { id: "mine", title: "Created by me", query: "is:open author:@me" },
      {
        id: "review",
        title: "Aguardando minha revisão",
        query: "is:open review-requested:@me",
      },
      { id: "assigned", title: "Atribuídos a mim", query: "is:open assignee:@me" },
      { id: "failing", title: "CI falhando", query: "is:open status:failure" },
    ])
  })

  test("uses safe defaults for unknown schema versions", () => {
    expect(parsePullRequestConfig({ version: 99 })).toEqual(DEFAULT_PULL_REQUEST_CONFIG)
  })

  test("normalizes limits, duplicate repositories and invalid sections", () => {
    const config = parsePullRequestConfig({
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
              id: "mine",
              title: "Mine",
              query: "is:open author:@me",
              columns: ["title", "ci", "title", "invalid"],
              sort: "number-asc",
              limit: 250,
            },
            { id: "mine", title: "Duplicate", query: "is:open" },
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
    expect(config.sections).toHaveLength(1)
    expect(config.sections[0]).toMatchObject({
      columns: ["title", "ci"],
      sort: "number-asc",
      limit: 100,
    })
    expect(resolvePullRequestProfile(config).repositories).toEqual(["team/api"])
  })

  test("writes atomically with private permissions and reads the same global settings", () => {
    const config = structuredClone(DEFAULT_PULL_REQUEST_CONFIG)
    config.scope = { host: "github.com", repositories: ["team/api"] }
    config.sections = [{ id: "review", title: "Review", query: "is:open review-requested:@me" }]
    savePullRequestConfig(config, configPath)
    expect(statSync(configPath).mode & 0o777).toBe(0o600)
    expect(loadPullRequestConfig(configPath)).toEqual({ config, error: null })
  })

  test("reports invalid YAML without rewriting the original file", () => {
    const invalidPath = join(temporaryDirectory, "invalid.yaml")
    const source = "version: [not closed"
    writeFileSync(invalidPath, source)
    const result = loadPullRequestConfig(invalidPath)
    expect(result.config).toEqual(DEFAULT_PULL_REQUEST_CONFIG)
    expect(result.error).toContain("Could not read")
    expect(readFileSync(invalidPath, "utf8")).toBe(source)
  })

  test("saves sections without pinning the launch repository", () => {
    const isolatedPath = join(temporaryDirectory, "sections.yaml")
    const sections = [{ id: "bugs", title: "Bugs", query: "label:bug" }]
    updatePullRequestConfig((config) => {
      config.sections = sections
    }, isolatedPath)
    const { config } = loadPullRequestConfig(isolatedPath)
    expect(config.scope).toBeNull()
    expect(
      resolvePullRequestProfile(config, { host: "github.com", repository: "team/api" }),
    ).toMatchObject({ sections, repositories: ["team/api"] })
    expect(
      resolvePullRequestProfile(config, { host: "github.com", repository: "team/web" }),
    ).toMatchObject({ sections, repositories: ["team/web"] })
  })
})
