import { afterEach, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse, stringify } from "yaml"
import { loadYamlConfiguration } from "../packages/core/src/config/index"
import { getShortcutActionDefinitions } from "../packages/core/src/keyboard/action-registry"
import { getDefaultShortcuts } from "../packages/core/src/keyboard/bindings"
import { sharedShortcutActions } from "../packages/core/src/keyboard/shared-bindings"

const roots: string[] = []
const tools = ["database", "git", "runner", "http", "terminal"] as const
const customCommon = {
  focusSearch: ["F13"],
  openActions: ["F14"],
  previousTab: ["F15"],
  nextTab: ["F16"],
  previousNestedTab: ["F17"],
  nextNestedTab: ["F18"],
}

function fixture(common: Record<string, unknown> = {}) {
  const root = mkdtempSync(join(tmpdir(), "tuiminal-global-shortcuts-"))
  roots.push(root)
  const main = join(root, "config.yml")
  writeFileSync(main, stringify({ shortcuts: { common } }))
  return {
    main,
    file: (tool: string) => join(root, `${tool}.yml`),
    load: () => loadYamlConfiguration({ configPath: main }),
  }
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

test("shared defaults are generated only in the main file", () => {
  const { main, file, load } = fixture()
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(parse(readFileSync(main, "utf8")).shortcuts.common).toEqual({
    focusSearch: ["/"],
    openActions: ["?"],
    previousTab: ["a"],
    nextTab: ["f"],
    previousNestedTab: ["z"],
    nextNestedTab: ["v"],
    choosePane: ["m"],
    moveUp: ["Up", "k"],
    moveDown: ["Down", "j"],
    moveLeft: ["Left", "h"],
    moveRight: ["Right", "l"],
    save: ["Ctrl+s"],
    toggleMaximize: ["F10"],
    previousPage: ["PageUp"],
    nextPage: ["PageDown"],
  })
  for (const tool of tools) {
    const persisted = parse(readFileSync(file(tool), "utf8")).shortcuts
    let sharedCount = 0
    for (const [context, actions] of Object.entries(getShortcutActionDefinitions(tool))) {
      for (const [action, definition] of Object.entries(actions)) {
        const shared = sharedShortcutActions(definition)
        if (!shared.length) continue
        sharedCount++
        expect(persisted[context]?.[action]).toBeUndefined()
        expect(loaded.tools[tool][context]?.[action]).toEqual([
          ...new Set(shared.flatMap((name) => loaded.main.shortcuts.common?.[name] ?? [])),
        ])
      }
    }
    expect(sharedCount).toBeGreaterThan(0)
  }
})

test("later global edits update every shared owner without rewriting tool files", () => {
  const { main, file, load } = fixture(customCommon)
  expect(load().warnings).toEqual([])
  const sources = tools.map((tool) => ({ tool, source: readFileSync(file(tool), "utf8") }))
  const updated = { ...customCommon, focusSearch: ["F19"], previousTab: [] }
  writeFileSync(main, stringify({ shortcuts: { common: updated } }))
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  for (const { tool, source } of sources) {
    expect(readFileSync(file(tool), "utf8")).toBe(source)
    for (const [context, actions] of Object.entries(getShortcutActionDefinitions(tool))) {
      for (const [action, definition] of Object.entries(actions)) {
        const shared = sharedShortcutActions(definition)
        if (shared.length)
          expect(loaded.tools[tool][context]?.[action]).toEqual([
            ...new Set(shared.flatMap((name) => loaded.main.shortcuts.common?.[name] ?? [])),
          ])
      }
    }
  }
})

test("old named shared defaults are removed while comments and alias consumers survive", () => {
  const { file, load } = fixture(customCommon)
  writeFileSync(
    file("git"),
    [
      "shortcuts:",
      "  local-target-picker:",
      '    focusSearch: &search ["/"] # use global search now',
      "  workspace:",
      "    toggleCompare: *search # keep this independent customization",
    ].join("\n"),
  )
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git["local-target-picker"]?.focusSearch).toEqual(["F13"])
  expect(loaded.tools.git.workspace?.toggleCompare).toEqual(["/"])
  const migrated = readFileSync(file("git"), "utf8")
  expect(migrated).toContain("use global search now")
  expect(migrated).toContain("keep this independent customization")
  expect(parse(migrated).shortcuts["local-target-picker"].focusSearch).toBeUndefined()
  expect(parse(migrated).shortcuts.workspace.toggleCompare).toEqual(["/"])
  const modified = statSync(file("git")).mtimeMs
  expect(load().warnings).toEqual([])
  expect(readFileSync(file("git"), "utf8")).toBe(migrated)
  expect(statSync(file("git")).mtimeMs).toBe(modified)
})

test.each(["focusSearch: F20", "focusSearch: null", "focusSearch: []"])(
  "custom shared overrides warn without discarding independent settings: %s",
  (entry) => {
    const { file, load } = fixture(customCommon)
    const original = `# personal settings\nshortcuts:\n  compare-branch-picker:\n    ${entry}\n  diffs:\n    refresh: F21\n`
    writeFileSync(file("git"), original)
    const loaded = load()
    expect(loaded.warnings).toHaveLength(1)
    expect(loaded.warnings[0]?.file).toBe(file("git"))
    expect(loaded.warnings[0]?.message).toContain("shortcuts.common.focusSearch")
    expect(loaded.tools.git["compare-branch-picker"]?.focusSearch).toEqual(["F13"])
    expect(loaded.tools.git.diffs?.refresh).toEqual(["F21"])
    expect(readFileSync(file("git"), "utf8")).toBe(original)
  },
)

test.each(["F13", "null", "[]"])(
  "local shared entries matching the global value migrate cleanly: %s",
  (value) => {
    const { file, load } = fixture({ focusSearch: value === "F13" ? ["F13"] : null })
    writeFileSync(file("git"), `shortcuts:\n  compare-branch-picker:\n    focusSearch: ${value}\n`)
    const loaded = load()
    expect(loaded.warnings).toEqual([])
    expect(loaded.tools.git["compare-branch-picker"]?.focusSearch).toEqual(
      value === "F13" ? ["F13"] : [],
    )
    expect(
      parse(readFileSync(file("git"), "utf8")).shortcuts["compare-branch-picker"].focusSearch,
    ).toBeUndefined()
  },
)

test("legacy shared defaults migrate through named actions into global ownership", () => {
  const { file, load } = fixture(customCommon)
  writeFileSync(
    file("git"),
    'shortcuts:\n  diffs:\n    "?": ["?"] # palette\n    "/": ["/"] # search\n    r: F20\n',
  )
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.diffs?.openActions).toEqual(["F14"])
  expect(loaded.tools.git["action-palette"]?.focusSearch).toEqual(["F13"])
  expect(loaded.tools.git.diffs?.refresh).toEqual(["F20"])
  const migrated = readFileSync(file("git"), "utf8")
  expect(migrated).toContain("# palette")
  expect(migrated).toContain("# search")
  expect(parse(migrated).shortcuts.diffs.openActions).toBeUndefined()
  expect(parse(migrated).shortcuts["action-palette"].focusSearch).toBeUndefined()
})

test("legacy custom shared keys remain on disk while unrelated legacy keys still apply", () => {
  const { file, load } = fixture(customCommon)
  const original = 'shortcuts:\n  diffs:\n    "/": F20\n    r: F21\n'
  writeFileSync(file("git"), original)
  const loaded = load()
  expect(loaded.warnings).toHaveLength(1)
  expect(loaded.warnings[0]?.message).toContain("shortcuts.common.focusSearch")
  expect(loaded.tools.git["action-palette"]?.focusSearch).toEqual(["F13"])
  expect(loaded.tools.git.diffs?.refresh).toEqual(["F21"])
  expect(readFileSync(file("git"), "utf8")).toBe(original)
})

test("an invalid main file falls back to common defaults while tool overrides remain usable", () => {
  const { main, file, load } = fixture()
  writeFileSync(main, "shortcuts: [invalid]\n")
  const original = "shortcuts:\n  diffs:\n    refresh: F21\n"
  writeFileSync(file("git"), original)
  const loaded = load()
  expect(loaded.warnings).toHaveLength(1)
  expect(loaded.warnings[0]?.file).toBe(main)
  expect(loaded.main.shortcuts).toEqual(getDefaultShortcuts("global"))
  expect(loaded.tools.git.diffs?.refresh).toEqual(["F21"])
  expect(loaded.tools.git["action-palette"]?.focusSearch).toEqual(["/"])
  expect(readFileSync(main, "utf8")).toBe("shortcuts: [invalid]\n")
})
