import { afterEach, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse, stringify } from "yaml"
import { loadYamlConfiguration } from "../packages/core/src/config/index"

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function migrate(source: string, common?: Record<string, unknown>) {
  const root = mkdtempSync(join(tmpdir(), "tuiminal-shortcut-regression-"))
  roots.push(root)
  const file = join(root, "git.yml")
  writeFileSync(file, source)
  if (common) writeFileSync(join(root, "config.yml"), stringify({ shortcuts: { common } }))
  const loaded = loadYamlConfiguration({ configPath: join(root, "config.yml") })
  return { loaded, text: readFileSync(file, "utf8") }
}

test("a legacy alias union preserves an existing named action that uses its YAML anchor", () => {
  const { loaded, text } = migrate(
    [
      "shortcuts:",
      "  configuration:",
      "    Up: &navigation [F6] # customized arrow",
      "  workspace:",
      "    toggleCompare: *navigation # reuse only F6",
    ].join("\n"),
    { moveUp: ["F6", "k"] },
  )
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.configuration?.moveUp).toEqual(["F6", "k"])
  expect(loaded.tools.git.workspace?.toggleCompare).toEqual(["F6"])
  expect(parse(text).shortcuts.workspace.toggleCompare).toEqual(["F6"])
  expect(text).toContain("# customized arrow")
  expect(text).toContain("# reuse only F6")
})

test("moving an aliased compare toggle before its anchor preserves its physical binding", () => {
  const { loaded, text } = migrate(
    [
      "shortcuts:",
      "  workspace:",
      '    showDiffs: ["1"]',
      "  configuration:",
      "    create: &key [F6]",
      "  compare:",
      "    c: *key # same customization",
    ].join("\n"),
  )
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.workspace?.toggleCompare).toEqual(["F6"])
  expect(parse(text).shortcuts.workspace.toggleCompare).toEqual(["F6"])
  expect(text).toContain("# same customization")
})

test("dropping an obsolete default retains other actions using its anchored value", () => {
  const { loaded, text } = migrate(
    [
      "shortcuts:",
      "  workspace:",
      "    Ctrl+p: &project [Ctrl+p] # old unused context",
      "  compare:",
      "    chooseProject: *project",
    ].join("\n"),
  )
  expect(loaded.warnings).toEqual([])
  expect(loaded.tools.git.compare?.chooseProject).toEqual(["Ctrl+p"])
  expect(parse(text).shortcuts.compare.chooseProject).toEqual(["Ctrl+p"])
  expect(text).toContain("# old unused context")
})
