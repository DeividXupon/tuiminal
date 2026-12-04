import { afterEach, expect, test } from "bun:test"
import {
  formatShortcutHints,
  getDefaultShortcuts,
  remapShortcutKey,
  setToolShortcuts,
  shortcutLabel,
  validateShortcuts,
} from "../packages/core/src/keyboard/bindings"
import { formatConfiguredHints } from "../packages/core/src/keyboard/shortcut-hints"
import { configuredPaletteActionForKey } from "../packages/core/src/ui/action-palette-shortcuts"
import type { ActionPaletteAction } from "../packages/core/src/ui/action-palette"

afterEach(() => {
  setToolShortcuts("git", getDefaultShortcuts("git"))
  setToolShortcuts("global", getDefaultShortcuts("global"))
})

test.each(["global", "git", "http", "database", "runner", "terminal"] as const)(
  "%s generates valid descriptive action names",
  (tool) => {
    const defaults = getDefaultShortcuts(tool)
    expect(validateShortcuts(tool, defaults)).toEqual(defaults)
    for (const actions of Object.values(defaults))
      for (const name of Object.keys(actions)) expect(name).toMatch(/^[a-z][a-zA-Z0-9]+$/)
  },
)

test("semantic actions compile to the existing event contract without altering the input", () => {
  setToolShortcuts("git", validateShortcuts("git", { workspace: { toggleCompare: "F6" } }))
  const physical = { name: "f6", sequence: "raw function key" }
  const mapped = remapShortcutKey("git", "workspace", physical)
  expect(mapped.name).toBe("c")
  expect(physical.name).toBe("f6")
  expect(physical.sequence).toBe("raw function key")
  expect(shortcutLabel("git", "workspace", "toggleCompare")).toBe("[F6]")
  expect(remapShortcutKey("git", "workspace", { name: "c" }).name).toBe("unbound-shortcut")
})

test("literal slash and bracket hints follow their semantic bindings", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { focusSearch: "F6" } }))
  setToolShortcuts(
    "git",
    validateShortcuts("git", {
      diffs: { previousHunk: "F7", nextHunk: "F8" },
    }),
  )
  expect(formatShortcutHints("git", "compare-branch-picker", "[/] Filtrar")).toBe("[F6] Filtrar")
  expect(formatShortcutHints("git", "diffs", "[[]/[]] Hunk")).toBe("[F7]/[F8] Hunk")
})

test("a retained alternative is shown even when the original hint names only a removed key", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { moveUp: ["k"] } }))
  expect(formatShortcutHints("git", "configuration", "[↑] Previous")).toBe("[K] Previous")
  expect(formatShortcutHints("git", "configuration", "[K/↑] Previous")).toBe("[K] Previous")
})

test("slash modifiers and existing compound hint syntax stay distinct", () => {
  const actions = {
    search: { defaultKeys: ["Ctrl+/"], dispatchKey: "Ctrl+/" },
    next: { defaultKeys: ["Ctrl+j"], dispatchKey: "Ctrl+j" },
    previous: { defaultKeys: ["Ctrl+k"], dispatchKey: "Ctrl+k" },
  }
  expect(
    formatConfiguredHints(
      actions,
      { search: ["F6"], next: ["F7"], previous: ["F8"] },
      "[Ctrl+/] Search [Ctrl+J/K] Move",
    ),
  ).toBe("[F6] Search [F7/F8] Move")
  expect(
    formatConfiguredHints(
      actions,
      { search: [], next: ["Ctrl+j"], previous: ["Ctrl+k"] },
      "[Ctrl+/] Search [Ctrl+J/K] Move",
    ),
  ).toBe(" Search [Ctrl+J/K] Move")
})

test.each(["issues", "pull-requests"])(
  "%s palette gives exact shifted commands priority across contexts",
  (context) => {
    const actions: ActionPaletteAction[] = [
      {
        id: "assign",
        key: { name: "a" },
        shortcut: "[A]",
        label: "Assign",
        description: "",
        tags: [],
        shortcutRef: {
          tool: "git",
          context: context === "issues" ? "issue-palette-actions" : "pull-request-palette-actions",
          action: "assign",
        },
      },
      {
        id: "unassign",
        key: { name: "a", shift: true },
        shortcut: "[Shift+A]",
        label: "Unassign",
        description: "",
        tags: [],
        shortcutRef: { tool: "git", context, action: "unassign" },
      },
    ]
    const shifted = { name: "a", shift: true }
    const plain = { name: "a" }
    expect(configuredPaletteActionForKey(actions, plain, plain)?.id).toBe("assign")
    expect(configuredPaletteActionForKey(actions, shifted, shifted)?.id).toBe("unassign")
    actions[1]!.disabledReason = "Unavailable"
    expect(configuredPaletteActionForKey(actions, shifted, shifted)).toBeNull()
  },
)
