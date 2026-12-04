import { afterEach, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse, stringify } from "yaml"
import { loadYamlConfiguration } from "../packages/core/src/config/index"

const roots: string[] = []
function fixture(common: Record<string, unknown>) {
  const root = mkdtempSync(join(tmpdir(), "tuiminal-navigation-config-"))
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

test("old arrow and Vim defaults move into global navigation without losing comments", () => {
  const { file, load } = fixture({ moveUp: ["F6"], moveDown: ["F7"] })
  writeFileSync(
    file("git"),
    [
      "shortcuts:",
      "  diffs:",
      "    Up: [Up] # arrow up",
      "    k: [k] # Vim up",
      "    Down: [Down] # arrow down",
      "    j: [j] # Vim down",
      "    r: F21 # keep local refresh",
    ].join("\n"),
  )
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.diffs?.moveUp).toEqual(["F6"])
  expect(loaded.tools.git.diffs?.moveDown).toEqual(["F7"])
  expect(loaded.tools.git.diffs?.refresh).toEqual(["F21"])
  const migrated = readFileSync(file("git"), "utf8")
  for (const comment of ["arrow up", "Vim up", "arrow down", "Vim down", "keep local refresh"])
    expect(migrated).toContain(comment)
  expect(parse(migrated).shortcuts.diffs.moveUp).toBeUndefined()
  expect(parse(migrated).shortcuts.diffs.moveDown).toBeUndefined()
  const modified = statSync(file("git")).mtimeMs
  expect(load().warnings).toEqual([])
  expect(statSync(file("git")).mtimeMs).toBe(modified)
})

test("custom legacy navigation is preserved on disk while the global pair wins", () => {
  const { file, load } = fixture({ moveUp: ["F6", "F7"] })
  const original =
    "# custom navigation\nshortcuts:\n  diffs:\n    Up: F20\n    k: null\n    r: F21\n"
  writeFileSync(file("git"), original)
  const loaded = load()
  expect(
    loaded.warnings.some((warning) => warning.message.includes("shortcuts.common.moveUp")),
  ).toBe(true)
  expect(loaded.tools.git.diffs?.moveUp).toEqual(["F6", "F7"])
  expect(loaded.tools.git.diffs?.refresh).toEqual(["F21"])
  expect(readFileSync(file("git"), "utf8")).toBe(original)
})

test("pane, save, maximize and paging defaults leave tool files and follow later global edits", () => {
  const { main, file, load } = fixture({
    choosePane: "F6",
    save: "F7",
    toggleMaximize: "F8",
    previousPage: "F9",
    nextPage: "F11",
  })
  writeFileSync(
    file("git"),
    "shortcuts:\n  diffs:\n    choosePane: m\n  configuration-section-editor:\n    save: Ctrl+s\n",
  )
  writeFileSync(
    file("http"),
    "shortcuts:\n  response:\n    toggleMaximize: F10\n    previousPage: PageUp\n    nextPage: PageDown\n",
  )
  let loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.diffs?.choosePane).toEqual(["F6"])
  expect(loaded.tools.git["configuration-section-editor"]?.save).toEqual(["F7"])
  expect(loaded.tools.http.response?.toggleMaximize).toEqual(["F8"])
  expect(loaded.tools.http.response?.previousPage).toEqual(["F9"])
  expect(loaded.tools.http.response?.nextPage).toEqual(["F11"])
  const git = readFileSync(file("git"), "utf8")
  const http = readFileSync(file("http"), "utf8")
  writeFileSync(
    main,
    stringify({
      shortcuts: {
        common: {
          choosePane: "F13",
          save: "F14",
          toggleMaximize: "F15",
          previousPage: [],
          nextPage: "F16",
        },
      },
    }),
  )
  loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.diffs?.choosePane).toEqual(["F13"])
  expect(loaded.tools.git["configuration-section-editor"]?.save).toEqual(["F14"])
  expect(loaded.tools.http.response?.toggleMaximize).toEqual(["F15"])
  expect(loaded.tools.http.response?.previousPage).toEqual([])
  expect(loaded.tools.http.response?.nextPage).toEqual(["F16"])
  expect(readFileSync(file("git"), "utf8")).toBe(git)
  expect(readFileSync(file("http"), "utf8")).toBe(http)
})

test("shared save does not absorb Database review or apply bindings", () => {
  const { file, load } = fixture({ save: "F13" })
  writeFileSync(
    file("database"),
    "shortcuts:\n  workspace:\n    reviewChanges: F20\n  changes-modal:\n    applyChanges: F21\n",
  )
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.database.query?.saveQuery).toEqual(["F13"])
  expect(loaded.tools.database.workspace?.reviewChanges).toEqual(["F20"])
  expect(loaded.tools.database["changes-modal"]?.applyChanges).toEqual(["F21"])
  const persisted = parse(readFileSync(file("database"), "utf8")).shortcuts
  expect(persisted.workspace.reviewChanges).toEqual("F20")
  expect(persisted["changes-modal"].applyChanges).toEqual("F21")
})

test("splitting navigation from a local action keeps its custom keys, comments and alias consumers", () => {
  const { file, load } = fixture({ moveRight: "F8" })
  writeFileSync(
    file("git"),
    [
      "shortcuts:",
      "  pull-requests:",
      "    openPreview: &preview [Enter, Right, l, F20] # custom preview action",
      "  workspace:",
      "    toggleCompare: *preview # preserve the original alias value",
    ].join("\n"),
  )
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git["pull-requests"]?.openPreview).toEqual(["Enter", "F20"])
  expect(loaded.tools.git["pull-requests"]?.moveRight).toEqual(["F8"])
  expect(loaded.tools.git.workspace?.toggleCompare).toEqual(["Enter", "Right", "l", "F20"])
  const source = readFileSync(file("git"), "utf8")
  expect(source).toContain("custom preview action")
  expect(source).toContain("preserve the original alias value")
  const persisted = parse(source).shortcuts
  expect(persisted["pull-requests"].openPreview).toEqual(["Enter", "F20"])
  expect(persisted["pull-requests"].moveRight).toBeUndefined()
  expect(persisted.workspace.toggleCompare).toEqual(["Enter", "Right", "l", "F20"])
  expect(load().warnings).toEqual([])
  expect(readFileSync(file("git"), "utf8")).toBe(source)
})

test("a disabled local activation remains disabled after its navigation keys become shared", () => {
  const { file, load } = fixture({ moveRight: "F8" })
  writeFileSync(file("git"), "shortcuts:\n  pull-requests:\n    openPreview: null # click only\n")
  const loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git["pull-requests"]?.openPreview).toEqual([])
  expect(loaded.tools.git["pull-requests"]?.moveRight).toEqual(["F8"])
  const source = readFileSync(file("git"), "utf8")
  expect(parse(source).shortcuts["pull-requests"].openPreview).toBeNull()
  expect(source).toContain("click only")
})

test("a multi-direction selector inherits the union of globals and removes only its old shared slot", () => {
  const { main, file, load } = fixture({
    moveUp: "F6",
    moveDown: "F7",
    moveLeft: "F8",
    moveRight: "F9",
  })
  writeFileSync(
    file("terminal"),
    "shortcuts:\n  location-dialog:\n    toggleLocation: [Up, Down, Left, Right, j, k] # every direction toggles\n    confirmLocation: F20\n",
  )
  let loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(new Set(loaded.tools.terminal["location-dialog"]?.toggleLocation)).toEqual(
    new Set(["F6", "F7", "F8", "F9"]),
  )
  expect(loaded.tools.terminal["location-dialog"]?.confirmLocation).toEqual(["F20"])
  const source = readFileSync(file("terminal"), "utf8")
  expect(source).toContain("every direction toggles")
  expect(parse(source).shortcuts["location-dialog"].toggleLocation).toBeUndefined()
  writeFileSync(
    main,
    stringify({
      shortcuts: {
        common: {
          moveUp: [],
          moveDown: "F7",
          moveLeft: "F8",
          moveRight: "F9",
        },
      },
    }),
  )
  loaded = load()
  expect(loaded.warnings).toEqual([])
  expect(new Set(loaded.tools.terminal["location-dialog"]?.toggleLocation)).toEqual(
    new Set(["F7", "F8", "F9"]),
  )
  expect(readFileSync(file("terminal"), "utf8")).toBe(source)
})

test.each([
  { entry: "selectLocal: l", expected: ["Ctrl+l"] },
  { entry: "l: l", expected: ["Ctrl+l"] },
  { entry: "selectLocal: [l, F20]", expected: ["Ctrl+l", "F20"] },
  { entry: "selectLocal: F20", expected: ["F20"] },
  { entry: "l: F20", expected: ["F20"] },
  { entry: "selectLocal: null", expected: [] },
])(
  "retired local letter defaults migrate without changing custom keys: $entry",
  ({ entry, expected }) => {
    const { file, load } = fixture({ moveRight: "F9" })
    writeFileSync(
      file("http"),
      `shortcuts:\n  source-picker:\n    ${entry} # local source selection\n`,
    )
    const loaded = load()
    expect(loaded.warnings).toEqual([])
    expect(loaded.tools.http["source-picker"]?.selectLocal).toEqual([...expected])
    const source = readFileSync(file("http"), "utf8")
    expect(source).toContain("local source selection")
    expect(load().warnings).toEqual([])
    expect(readFileSync(file("http"), "utf8")).toBe(source)
  },
)
