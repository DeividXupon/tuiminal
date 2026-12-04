import { afterAll, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse as parseYaml, stringify } from "yaml"
import { parseIssueConfig } from "../packages/feature-git/src/model/issue/config"
import { parsePullRequestConfig } from "../packages/feature-git/src/model/pr/config"
import {
  loadIssueConfig,
  updateIssueConfig,
} from "../packages/feature-git/src/storage/issue/config"
import {
  loadPullRequestConfig,
  updatePullRequestConfig,
} from "../packages/feature-git/src/storage/pr/config"

const temporaryDirectory = mkdtempSync(join(tmpdir(), "tuiminal-remote-config-"))
afterAll(() => rmSync(temporaryDirectory, { recursive: true, force: true }))

test.each([
  ["PR", parsePullRequestConfig, 2 / 3],
  ["Issue", parseIssueConfig, 0.5],
] as const)(
  "%s config keeps customized sections and normalizes shared fields",
  (_, parse, defaultHeight) => {
    const config = parse({
      version: 1,
      defaults: {
        host: " enterprise.example ",
        pageSize: 3.8,
        refreshSeconds: Number.NaN,
        preview: { open: false, position: "invalid", widthRatio: 0, heightRatio: 1 },
      },
      profiles: {
        "/project": {
          host: " project.example ",
          repositories: ["team/api", "team/api", "invalid"],
          previewPosition: "auto",
          sections: [
            {
              id: "mine",
              title: " Custom ",
              query: " is:open ",
              columns: ["title", "title", "invalid"],
              sort: "not-a-sort",
              limit: 0.8,
            },
            { id: "mine", title: "Duplicate", query: "is:closed" },
          ],
        },
        " ": { repositories: ["team/hidden"] },
      },
      repoPaths: {
        "team/api": [" /checkout ", " /checkout ", ""],
        invalid: ["/ignored"],
      },
    })

    expect(config.defaults).toMatchObject({
      host: "enterprise.example",
      pageSize: 3,
      refreshSeconds: 300,
      preview: {
        open: false,
        position: "normal",
        mobilePosition: "normal",
        widthRatio: 0.25,
        mobileHeightRatio: defaultHeight,
      },
    })
    expect(config.scope).toEqual({ host: "project.example", repositories: ["team/api"] })
    expect(config.sections).toEqual([
      { id: "mine", title: "Custom", query: "is:open", columns: ["title"], limit: 1 },
    ])
    expect(config).not.toHaveProperty("profiles")
    expect(config.repoPaths).toEqual({ "team/api": [" /checkout "] })
  },
)

test.each([
  ["pr", loadPullRequestConfig, updatePullRequestConfig],
  ["issues", loadIssueConfig, updateIssueConfig],
] as const)(
  "%s migrates project settings and writes one global configuration",
  (kind, load, update) => {
    const path = join(temporaryDirectory, `git-${kind}.yaml`)
    const bugs = { id: "custom", title: "Bugs", query: "label:bug" }
    const support = { id: "custom", title: "Support", query: "label:support" }
    const source = stringify({
      version: 1,
      defaults: { preview: { open: false, position: "bottom", widthRatio: 0.4, heightRatio: 0.6 } },
      profiles: {
        "/project/api": { repositories: ["team/api"], sections: [bugs], previewPosition: "right" },
        "/project/web": { repositories: ["team/web", "team/api"], sections: [bugs] },
        "/project/support": { repositories: ["team/web"], sections: [support] },
        "/project/enterprise": { repositories: ["org/internal"], host: "enterprise.example" },
      },
      repoPaths: { "github.com/team/api": ["/project/api"] },
    })
    writeFileSync(path, source)
    const config = load(path).config
    expect(config.scope).toEqual({ host: "github.com", repositories: ["team/api", "team/web"] })
    expect(config.sections).toEqual([bugs, { ...support, id: "custom-2" }])
    expect(readFileSync(path, "utf8")).toBe(source)

    const saved = update((current) => {
      current.scope = { host: "github.com", repositories: [] }
      current.defaults.preview.mobilePosition = "inverted"
      current.defaults.preview.mobileHeightRatio = 0.6
    }, path)
    const persisted = readFileSync(path, "utf8")
    expect(parseYaml(persisted)).toEqual(saved)
    expect(persisted).not.toContain("previewPosition")
    expect(persisted).not.toContain("heightRatio:")
    expect(persisted).not.toContain("profiles:")
    expect(load(path).config).toEqual(saved)
    expect(saved.scope).toEqual({ host: "github.com", repositories: [] })
    expect(saved.defaults.preview).toEqual({
      open: false,
      position: "normal",
      mobilePosition: "inverted",
      widthRatio: 0.4,
      mobileHeightRatio: 0.6,
    })
    expect(readFileSync(`${path}.bak`, "utf8")).toBe(source)
  },
)
