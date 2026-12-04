import { afterEach, expect, test } from "bun:test"
import {
  formatShortcutHints,
  getDefaultShortcuts,
  remapShortcutKey,
  setToolShortcuts,
  shortcutMatches,
  validateShortcuts,
} from "../packages/core/src/keyboard/bindings"
import { eventShortcut, keyForShortcut } from "../packages/core/src/keyboard/key-combination"

afterEach(() => {
  for (const tool of ["global", "git", "database", "http", "runner", "terminal"] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

test("global pane selection reaches every existing tool chooser without repurposing message M", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { choosePane: "F6" } }))
  for (const [tool, context] of [
    ["git", "diffs"],
    ["git", "compare"],
    ["git", "pull-requests"],
    ["database", "workspace"],
    ["database", "query-results"],
    ["http", "request"],
    ["runner", "workspace"],
    ["terminal", "actions"],
  ] as const) {
    expect(shortcutMatches(tool, context, "choosePane", keyForShortcut("F6"))).toBe(true)
    expect(remapShortcutKey(tool, context, keyForShortcut("F6")).name).toBe("m")
    expect(shortcutMatches(tool, context, "choosePane", keyForShortcut("m"))).toBe(false)
    expect(formatShortcutHints(tool, context, "[M] Painéis")).toBe("[F6] Painéis")
  }
  expect(
    shortcutMatches("terminal", "agent-message-history", "showMessage", keyForShortcut("m")),
  ).toBe(true)
  expect(remapShortcutKey("git", "pane-selection", keyForShortcut("F6")).name).toBe("m")
  expect(remapShortcutKey("git", "pane-selection", keyForShortcut("Esc")).name).toBe("escape")
  expect(remapShortcutKey("git", "pane-selection", keyForShortcut("m")).name).toBe(
    "unbound-shortcut",
  )
  expect(formatShortcutHints("git", "pane-selection", "[Esc/M] Fechar")).toBe("[Esc/F6] Fechar")
})

test("global save follows save actions while review, apply and submit retain their local keys", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { save: "F7" } }))
  for (const [tool, context, action] of [
    ["git", "configuration-section-editor", "save"],
    ["database", "query-editor", "saveQuery"],
    ["database", "connection-modal", "saveConnection"],
    ["http", "request", "saveDocument"],
    ["http", "environment-manager-modal", "saveEnvironment"],
    ["runner", "configuration-editor", "saveConfiguration"],
    ["runner", "save-command-modal", "saveCommand"],
  ] as const) {
    expect(shortcutMatches(tool, context, action, keyForShortcut("F7"))).toBe(true)
    expect(eventShortcut(remapShortcutKey(tool, context, keyForShortcut("F7")))).toBe("Ctrl+s")
    expect(shortcutMatches(tool, context, action, keyForShortcut("Ctrl+s"))).toBe(false)
  }
  for (const [tool, context, action] of [
    ["git", "pull-request-action-modal", "submit"],
    ["database", "query-results", "reviewChanges"],
    ["database", "changes-modal", "applyChanges"],
  ] as const)
    expect(shortcutMatches(tool, context, action, keyForShortcut("Ctrl+s"))).toBe(true)
})

test("global maximize and paging resolve to each owner's canonical event", () => {
  setToolShortcuts(
    "global",
    validateShortcuts("global", {
      common: { toggleMaximize: "F8", previousPage: "F9", nextPage: "F11" },
    }),
  )
  for (const [tool, context] of [
    ["git", "console"],
    ["database", "query"],
    ["http", "request"],
  ] as const)
    expect(remapShortcutKey(tool, context, keyForShortcut("F8")).name).toBe("f10")
  expect(formatShortcutHints("git", "console", "[F10] Maximizar")).toBe("[F8] Maximizar")
  expect(remapShortcutKey("http", "response", keyForShortcut("F9")).name).toBe("pageup")
  expect(remapShortcutKey("http", "response", keyForShortcut("F11")).name).toBe("pagedown")
  expect(eventShortcut(remapShortcutKey("git", "pull-request-preview", keyForShortcut("F9")))).toBe(
    "Ctrl+u",
  )
  expect(
    eventShortcut(remapShortcutKey("git", "pull-request-preview", keyForShortcut("F11"))),
  ).toBe("Ctrl+d")
})
