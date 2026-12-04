import { afterEach, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse, stringify } from "yaml"
import { loadYamlConfiguration } from "../packages/core/src/config/index"
import { getShortcutActionDefinitions } from "../packages/core/src/keyboard/action-registry"
import { normalizeShortcutConfiguration } from "../packages/core/src/keyboard/action-migration"
import { getDefaultShortcuts } from "../packages/core/src/keyboard/bindings"
import { TOOL_SHORTCUT_KEYS } from "../packages/core/src/keyboard/defaults"
import { normalizeShortcut } from "../packages/core/src/keyboard/key-combination"

const roots: string[] = []
function fixture(tool: string, source: string, common?: Record<string, unknown>) {
  const root = mkdtempSync(join(tmpdir(), "tuiminal-semantic-yaml-"))
  roots.push(root)
  const file = join(root, `${tool}.yml`)
  writeFileSync(file, source)
  if (common) writeFileSync(join(root, "config.yml"), stringify({ shortcuts: { common } }))
  return { file, load: () => loadYamlConfiguration({ configPath: join(root, "config.yml") }) }
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

for (const tool of ["database", "git", "runner", "http", "terminal"] as const) {
  test(`${tool} migrates a complete historical default file and is idempotent`, () => {
    const shortcuts = Object.fromEntries(
      Object.entries(TOOL_SHORTCUT_KEYS[tool] ?? {}).map(([context, keys]) => [
        context,
        Object.fromEntries(
          keys.map((key) => {
            const normalized = normalizeShortcut(key)
            return [normalized, [normalized]]
          }),
        ),
      ]),
    )
    const { file, load } = fixture(tool, `# My ${tool} shortcuts\n${stringify({ shortcuts })}`)
    const loaded = load()
    expect(loaded.warnings).toEqual([])
    const migrated = readFileSync(file, "utf8")
    expect(migrated).toContain(`# My ${tool} shortcuts`)
    const parsed = parse(migrated).shortcuts
    const definitions = getShortcutActionDefinitions(tool)
    for (const [context, bindings] of Object.entries(parsed)) {
      for (const action of Object.keys(bindings as object))
        expect(Object.hasOwn(definitions[context] ?? {}, action)).toBe(true)
    }
    const modified = statSync(file).mtimeMs
    expect(load().warnings).toEqual([])
    expect(readFileSync(file, "utf8")).toBe(migrated)
    expect(statSync(file).mtimeMs).toBe(modified)
  })
}

for (const [tool, context, key, action] of [
  ["database", "cell-editor", "Ctrl+n", "toggleNull"],
  ["git", "configuration-section-editor", "Ctrl+s", "save"],
  ["http", "postman-workspace-create-modal", "Enter", "createWorkspace"],
  ["runner", "save-command-modal", "Ctrl+s", "saveCommand"],
  ["terminal", "provider-picker", "Enter", "selectProvider"],
] as const) {
  test.each(["F24", null])(
    `${tool} preserves custom or disabled ${context}.${key}: %j`,
    (value) => {
      const { file, load } = fixture(
        tool,
        `# keep my settings\n${stringify({ shortcuts: { [context]: { [key]: value } } })}`,
        key === "Ctrl+s" ? { save: value } : undefined,
      )
      const loaded = load()
      expect(loaded.warnings).toEqual([])
      expect(loaded.tools[tool][context]?.[action]).toEqual(value === null ? [] : [value])
      expect(readFileSync(file, "utf8")).toContain("# keep my settings")
      expect(parse(readFileSync(file, "utf8")).shortcuts[context][key]).toBeUndefined()
    },
  )
}

test.each(["[r]", "null", "[]"])(
  "obsolete default or disabled shortcuts retain comments (%s)",
  (value) => {
    const { file, load } = fixture(
      "runner",
      `shortcuts:\n  workspace:\n    r: ${value} # old inactive shortcut\n`,
    )
    expect(load().warnings).toEqual([])
    const migrated = readFileSync(file, "utf8")
    expect(migrated).toContain("# old inactive shortcut")
    expect(parse(migrated).shortcuts.workspace.r).toBeUndefined()
  },
)

test("a customized obsolete shortcut warns without losing its value", () => {
  const original = "shortcuts:\n  workspace:\n    r: F24 # user setting\n"
  const { file, load } = fixture("runner", original)
  const loaded = load()
  expect(loaded.warnings).toHaveLength(1)
  expect(loaded.warnings[0]?.message).toContain("obsolete shortcut has a custom binding")
  expect(readFileSync(file, "utf8")).toBe(original)
})

test("legacy navigation merges effective aliases while retaining disabled alternatives and comments", () => {
  const { file, load } = fixture(
    "git",
    [
      "# personal keys",
      "shortcuts:",
      "  configuration:",
      "    # previous row",
      "    Up: F6 # use the function key",
      "    k: null # disable Vim navigation",
      "    Down: [] # no arrow down",
    ].join("\n"),
    { moveUp: "F6", moveDown: "j" },
  )
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.configuration?.moveUp).toEqual(["F6"])
  expect(loaded.tools.git.configuration?.moveDown).toEqual(["j"])
  const source = readFileSync(file, "utf8")
  for (const comment of [
    "personal keys",
    "previous row",
    "use the function key",
    "disable Vim navigation",
    "no arrow down",
  ])
    expect(source).toContain(comment)
  expect(parse(source).shortcuts.configuration.Up).toBeUndefined()
})

test.each([
  { workspace: "[F6]", compare: "[c]", expected: ["F6"] },
  { workspace: "[c]", compare: "[F7]", expected: ["F7"] },
  { workspace: "[F6]", compare: "[F6]", expected: ["F6"] },
  { workspace: "null", compare: "[c]", expected: [] },
  { workspace: "[c]", compare: "[]", expected: [] },
  { workspace: "null", compare: "[]", expected: [] },
])(
  "Git toggle unifies customizations without resurrecting C: %j",
  ({ workspace, compare, expected }) => {
    const { file, load } = fixture(
      "git",
      `shortcuts:\n  workspace:\n    c: ${workspace}\n  compare:\n    c: ${compare}\n`,
    )
    const loaded = load()
    expect(loaded.warnings).toEqual([])
    expect(loaded.tools.git.workspace?.toggleCompare).toEqual([...expected])
    expect(parse(readFileSync(file, "utf8")).shortcuts.compare.c).toBeUndefined()
  },
)

test("incompatible old Git toggle customizations preserve the entire original file", () => {
  const original = "# choose later\nshortcuts:\n  workspace:\n    c: F6\n  compare:\n    c: F7\n"
  const { file, load } = fixture("git", original)
  const loaded = load()
  expect(loaded.warnings).toHaveLength(1)
  expect(loaded.warnings[0]?.message).toContain("incompatible")
  expect(loaded.tools.git).toEqual(getDefaultShortcuts("git"))
  expect(readFileSync(file, "utf8")).toBe(original)
})

test("a customized overloaded Git key retains both independently owned functions", () => {
  const { load } = fixture("git", "shortcuts:\n  diffs:\n    d: F6\n    s: null\n")
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.diffs?.discardChanges).toEqual(["F6"])
  expect(loaded.tools.git.history?.showDiffs).toEqual(["F6"])
  expect(loaded.tools.git.diffs?.startPartialStage).toEqual([])
  expect(loaded.tools.git["partial-stage"]?.toggleGranularity).toEqual([])
})

test("legacy palette search points to its global action while preserving the local customization", () => {
  const original = 'shortcuts:\n  diffs:\n    "/": F6\n'
  const { file, load } = fixture("git", original)
  const loaded = load()
  expect(loaded.warnings).toHaveLength(1)
  expect(loaded.warnings[0]?.message).toContain("shortcuts.common.focusSearch")
  expect(loaded.tools.git["action-palette"]?.focusSearch).toEqual(["/"])
  expect(readFileSync(file, "utf8")).toBe(original)
})

test("disjoint old and named actions can coexist during migration", () => {
  const { file, load } = fixture(
    "git",
    "shortcuts:\n  workspace:\n    toggleCompare: F6\n  diffs:\n    r: F7\n",
  )
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.workspace?.toggleCompare).toEqual(["F6"])
  expect(loaded.tools.git.diffs?.refresh).toEqual(["F7"])
  expect(readFileSync(file, "utf8")).not.toContain("    r:")
})

test.each(["F6", "F7"])(
  "old and named entries for one action are ambiguous even when equal (%s)",
  (key) => {
    const original = `# leave intact\nshortcuts:\n  workspace:\n    c: F6\n    toggleCompare: ${key}\n`
    const { file, load } = fixture("git", original)
    const loaded = load()
    expect(loaded.warnings).toHaveLength(1)
    expect(loaded.warnings[0]?.message).toContain("duplicate legacy and named action")
    expect(readFileSync(file, "utf8")).toBe(original)
  },
)

test("new defaults cannot silently overwrite a migrated shortcut collision", () => {
  const original = "shortcuts:\n  workspace:\n    c: '2' # conflicts with PR navigation\n"
  const { file, load } = fixture("git", original)
  const loaded = load()
  expect(loaded.warnings).toHaveLength(1)
  expect(loaded.warnings[0]?.message).toContain("conflict")
  expect(readFileSync(file, "utf8")).toBe(original)
})

test("legacy spellings are normalized but semantic identifiers remain case-sensitive", () => {
  expect(
    normalizeShortcutConfiguration("git", {
      "configuration-section-editor": { "Control+S": "F24" },
    })["configuration-section-editor"]?.save,
  ).toEqual(["F24"])
  for (const action of ["Refresh", "REFRESH"])
    expect(() => normalizeShortcutConfiguration("git", { diffs: { [action]: "F24" } })).toThrow(
      "unknown key",
    )
})

test.each(["F6", "null"])(
  "legacy YAML anchor values retain their effective binding (%s)",
  (key) => {
    const { file, load } = fixture(
      "git",
      `shortcuts:\n  configuration:\n    Up: &chosen ${key}\n    k: *chosen\n`,
      { moveUp: key === "null" ? null : key },
    )
    const loaded = load()
    expect(loaded.warnings).toEqual([])
    expect(loaded.tools.git.configuration?.moveUp).toEqual(key === "null" ? [] : ["F6"])
    expect(() => parse(readFileSync(file, "utf8"))).not.toThrow()
  },
)

test("normalization does not mutate caller-owned configuration", () => {
  const source = { workspace: { c: ["F6"] } }
  const normalized = normalizeShortcutConfiguration("git", source)
  expect(normalized.workspace?.toggleCompare).toEqual(["F6"])
  normalized.workspace?.toggleCompare?.push("F7")
  expect(source).toEqual({ workspace: { c: ["F6"] } })
})
