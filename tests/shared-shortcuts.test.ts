import { afterEach, expect, test } from "bun:test"
import { getShortcutActionDefinitions } from "../packages/core/src/keyboard/action-registry"
import {
  formatShortcutHints,
  getDefaultShortcutConfiguration,
  getDefaultShortcuts,
  getToolShortcuts,
  remapShortcutKey,
  setToolShortcuts,
  shortcutLabel,
  shortcutMatches,
  validateShortcuts,
} from "../packages/core/src/keyboard/bindings"
import { eventShortcut, keyForShortcut } from "../packages/core/src/keyboard/key-combination"
import { sharedShortcutActions } from "../packages/core/src/keyboard/shared-bindings"

const tools = ["database", "git", "http", "runner", "terminal"] as const
const customized = {
  focusSearch: ["F13"],
  openActions: ["F14"],
  previousTab: ["F15"],
  nextTab: ["F16"],
  previousNestedTab: ["F17"],
  nextNestedTab: ["F18"],
  choosePane: ["F19"],
  moveUp: ["F20"],
  moveDown: ["F21"],
  moveLeft: ["F22"],
  moveRight: ["F23"],
  save: ["F24"],
  toggleMaximize: ["Ctrl+F13"],
  previousPage: ["Ctrl+F14"],
  nextPage: ["Ctrl+F15"],
}

afterEach(() => {
  for (const tool of ["global", ...tools] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

test("global defaults exclusively own common actions in generated configuration", () => {
  expect(getDefaultShortcutConfiguration("global").common).toEqual({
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
    const persisted = getDefaultShortcutConfiguration(tool)
    for (const [context, definitions] of Object.entries(getShortcutActionDefinitions(tool)))
      for (const [action, definition] of Object.entries(definitions))
        if (sharedShortcutActions(definition).length)
          expect(persisted[context]?.[action]).toBeUndefined()
  }
})

test("every shared owner dispatches and displays the global key, ignoring local overrides", () => {
  const global = validateShortcuts("global", { common: customized })
  setToolShortcuts("global", global)
  for (const tool of tools) {
    const local = getDefaultShortcuts(tool)
    // Full old generated files and explicit local overrides cannot shadow globals.
    for (const [context, definitions] of Object.entries(getShortcutActionDefinitions(tool)))
      for (const [action, definition] of Object.entries(definitions))
        if (sharedShortcutActions(definition).length) local[context]![action] = ["Ctrl+Alt+F24"]
    setToolShortcuts(tool, local)
    const effective = getToolShortcuts(tool)
    for (const [context, definitions] of Object.entries(getShortcutActionDefinitions(tool))) {
      for (const [action, definition] of Object.entries(definitions)) {
        const shared = sharedShortcutActions(definition)
        if (!shared.length) continue
        const physicalKeys = shared.flatMap((globalAction) => customized[globalAction])
        expect(effective[context]?.[action]).toEqual(physicalKeys)
        expect(shortcutLabel(tool, context, action)).toBe(`[${physicalKeys.join("/")}]`)
        for (const physical of physicalKeys) {
          expect(shortcutMatches(tool, context, action, keyForShortcut(physical))).toBe(true)
          expect(eventShortcut(remapShortcutKey(tool, context, keyForShortcut(physical)))).toBe(
            definition.dispatchKey,
          )
        }
        expect(shortcutMatches(tool, context, action, keyForShortcut("Ctrl+Alt+F24"))).toBe(false)
        for (const previous of definition.defaultKeys)
          expect(shortcutMatches(tool, context, action, keyForShortcut(previous))).toBe(false)
      }
    }
  }
})

test("changing globals invalidates already compiled tool contexts, including disabled actions", () => {
  setToolShortcuts("git", getDefaultShortcuts("git"))
  expect(remapShortcutKey("git", "compare-branch-picker", keyForShortcut("/")).name).toBe("/")
  setToolShortcuts("global", validateShortcuts("global", { common: customized }))
  expect(remapShortcutKey("git", "compare-branch-picker", keyForShortcut("F13")).name).toBe("/")
  expect(remapShortcutKey("git", "compare-branch-picker", keyForShortcut("/")).name).toBe(
    "unbound-shortcut",
  )
  setToolShortcuts("global", validateShortcuts("global", { common: { focusSearch: null } }))
  expect(shortcutLabel("git", "compare-branch-picker", "focusSearch")).toBe("")
  expect(remapShortcutKey("git", "compare-branch-picker", keyForShortcut("/")).name).toBe(
    "unbound-shortcut",
  )
})

test("unrelated meanings of slash and a/f/z/v keep their local bindings", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: customized }))
  for (const [tool, context, action, key] of [
    ["git", "diffs", "stageSelection", "a"],
    ["git", "diffs", "changeLayout", "v"],
    ["git", "pull-requests", "approve", "v"],
    ["runner", "workspace", "openActions", "a"],
    ["runner", "workspace", "filterLogs", "f"],
    ["runner", "workspace", "focusCommandInput", "/"],
    ["http", "request", "focusUrl", "/"],
    ["http", "request-multipart-table", "selectFilePart", "f"],
    ["database", "query", "focusEditor", "a"],
    ["terminal", "actions", "newAgent", "a"],
  ] as const)
    expect(shortcutMatches(tool, context, action, keyForShortcut(key))).toBe(true)
})

test("shared directional and search hints use the effective global bindings", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: customized }))
  expect(formatShortcutHints("git", "pull-request-preview", "[A←] [F→] [Z←] [V→] [/] [?]")).toBe(
    "[F15←] [F16→] [F17←] [F18→] [F13] [F14]",
  )
})

test("modified function keys do not trigger a shared unmodified binding", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: customized }))
  const shifted = keyForShortcut("Shift+F15")
  expect(shortcutMatches("global", "common", "previousTab", shifted)).toBe(false)
  expect(shortcutMatches("git", "pull-requests", "previousSection", shifted)).toBe(false)
  expect(remapShortcutKey("git", "pull-requests", shifted)).toBe(shifted)
  const modified = keyForShortcut("Ctrl+Shift+a")
  expect(remapShortcutKey("git", "pull-requests", modified)).toBe(modified)
})

test("remapping shared defaults suppresses keys newly inherited by old owners", () => {
  setToolShortcuts(
    "global",
    validateShortcuts("global", { common: { previousPage: "F6", moveUp: "F7" } }),
  )
  expect(remapShortcutKey("git", "pull-request-preview", keyForShortcut("PageUp")).name).toBe(
    "unbound-shortcut",
  )
  expect(remapShortcutKey("git", "pull-request-preview", keyForShortcut("Ctrl+u")).name).toBe(
    "unbound-shortcut",
  )
  expect(eventShortcut(remapShortcutKey("git", "pull-request-preview", keyForShortcut("F6")))).toBe(
    "Ctrl+u",
  )
  expect(remapShortcutKey("git", "console", keyForShortcut("k")).name).toBe("unbound-shortcut")
  expect(formatShortcutHints("git", "console", "[K] Previous")).toBe("[F7] Previous")
})

test("global remaps reject collisions with local defaults before loading tool fallbacks", () => {
  expect(() =>
    validateShortcuts("global", {
      workspace: { settings: "F6" },
      common: { focusSearch: "F6" },
    }),
  ).toThrow("conflict")
  expect(() => validateShortcuts("global", { common: { focusSearch: "r" } })).toThrow("conflict")
  expect(() => validateShortcuts("global", { common: { nextTab: "a" } })).toThrow("conflict")
  const global = validateShortcuts("global", { common: { focusSearch: "F13" } })
  expect(() => validateShortcuts("git", { "pull-requests": { refresh: "F13" } }, global)).toThrow(
    "conflict",
  )
})
