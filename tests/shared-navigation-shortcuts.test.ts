import { afterEach, expect, test } from "bun:test"
import { getShortcutActionDefinitions } from "../packages/core/src/keyboard/action-registry"
import {
  getDefaultShortcuts,
  getToolShortcuts,
  remapShortcutKey,
  setToolShortcuts,
  validateShortcuts,
} from "../packages/core/src/keyboard/bindings"
import { eventShortcut, keyForShortcut } from "../packages/core/src/keyboard/key-combination"

const tools = ["database", "git", "http", "runner", "terminal"] as const
afterEach(() => {
  for (const tool of ["global", ...tools] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

function configure(common: Record<string, string[]>) {
  setToolShortcuts("global", validateShortcuts("global", { common }))
}
const remapped = (tool: (typeof tools)[number], context: string, key: string) =>
  eventShortcut(remapShortcutKey(tool, context, keyForShortcut(key)))

test("all owned directions share arrow and Vim defaults", () => {
  setToolShortcuts("global", getDefaultShortcuts("global"))
  for (const tool of tools) {
    const bindings = getToolShortcuts(tool)
    for (const [context, actions] of Object.entries(getShortcutActionDefinitions(tool))) {
      for (const [action, definition] of Object.entries(actions)) {
        if (!definition.globalAction?.startsWith("move")) continue
        const expected = getDefaultShortcuts("global").common![definition.globalAction]!
        expect(bindings[context]![action]).toEqual(expected)
        for (const key of expected)
          expect(remapped(tool, context, key)).toBe(definition.dispatchKey)
      }
    }
  }
})

test("shared directions do not take away Enter, Escape, Tab or Shift+Tab alternatives", () => {
  configure({ moveUp: ["F6"], moveDown: ["F7"], moveLeft: ["F8"], moveRight: ["F9"] })
  expect(remapped("git", "pull-requests", "F9")).toBe("Right")
  expect(remapped("git", "pull-requests", "Enter")).toBe("Enter")
  expect(remapped("git", "pull-request-preview", "F8")).toBe("Left")
  expect(remapped("git", "pull-request-preview", "Esc")).toBe("Esc")
  expect(remapped("http", "collection-menu", "F7")).toBe("Down")
  expect(remapped("http", "collection-menu", "Tab")).toBe("Tab")
  expect(remapped("http", "collection-menu", "F6")).toBe("Up")
  expect(remapped("http", "collection-menu", "Shift+Tab")).toBe("Shift+Tab")
})

test("all-direction toggles and mixed page controls combine independently configured groups", () => {
  configure({
    moveUp: ["F6"],
    moveDown: ["F7"],
    moveLeft: ["F8"],
    moveRight: ["F9"],
    previousPage: ["F11"],
    nextPage: ["F12"],
  })
  for (const key of ["F6", "F7", "F8", "F9"])
    expect(remapped("terminal", "location-dialog", key)).toBe("Up")
  expect(remapped("terminal", "remote-sync-preview", "F8")).toBe("Left")
  expect(remapped("terminal", "remote-sync-preview", "F11")).toBe("Left")
  expect(remapped("terminal", "remote-sync-preview", "F9")).toBe("Right")
  expect(remapped("terminal", "remote-sync-preview", "F12")).toBe("Right")
  expect(remapped("runner", "workspace", "F12")).toBe("PageDown")
})

test("unrelated letter commands keep dedicated shortcuts while movement owns h and l", () => {
  setToolShortcuts("global", getDefaultShortcuts("global"))
  expect(remapped("database", "query", "l")).toBe("l")
  expect(getToolShortcuts("database").query!.clearQuery).toEqual(["l"])
  expect(remapped("database", "query-results", "l")).toBe("Right")
  expect(remapped("http", "source-picker", "l")).toBe("Right")
  expect(remapped("http", "source-picker", "Ctrl+l")).toBe("l")
  expect(remapped("runner", "workspace-multi", "h")).toBe("Left")
  expect(remapped("runner", "workspace-multi", "Ctrl+o")).toBe("Ctrl+o")
})
