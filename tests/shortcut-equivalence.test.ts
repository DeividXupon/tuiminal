import { afterEach, expect, test } from "bun:test"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
  remapShortcutKey,
  formatShortcutHints,
  type ShortcutTool,
} from "../packages/core/src/keyboard/bindings"
import { EQUIVALENT_SHORTCUT_ACTIONS } from "../packages/core/src/keyboard/equivalent-actions"
import {
  eventShortcut,
  keyForShortcut,
  normalizeShortcut,
} from "../packages/core/src/keyboard/key-combination"
import { getShortcutActionDefinitions } from "../packages/core/src/keyboard/action-registry"
import { normalizeShortcutConfiguration } from "../packages/core/src/keyboard/action-migration"
import { sharedShortcutActions } from "../packages/core/src/keyboard/shared-bindings"

afterEach(() => {
  for (const tool of ["global", "database", "git", "http", "runner", "terminal"] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

const customizedDirections = {
  moveUp: ["F13"],
  moveDown: ["F14"],
  moveLeft: ["F15"],
  moveRight: ["F16"],
  previousPage: ["F17"],
  nextPage: ["F18"],
}

for (const [tool, contexts] of Object.entries(EQUIVALENT_SHORTCUT_ACTIONS)) {
  for (const [context, groups] of Object.entries(contexts)) {
    for (const group of groups) {
      test(`${tool}/${context} accepts equivalent ${group.join("/")} bindings`, () => {
        const typedTool = tool as ShortcutTool
        const definitions = getShortcutActionDefinitions(typedTool)[context]!
        const names = group.map(
          (key) =>
            Object.entries(definitions).find(([, definition]) =>
              definition.legacy?.some((source) => source.context === context && source.key === key),
            )?.[0],
        )
        for (const name of names) expect(name).toBeDefined()
        const legacy = { [context]: Object.fromEntries(group.map((key) => [key, "F6"])) }
        const migrated = normalizeShortcutConfiguration(typedTool, legacy)
        for (const name of new Set(names)) expect(migrated[context]?.[name!]).toEqual(["F6"])
        const global = validateShortcuts("global", { common: customizedDirections })
        const bindings = validateShortcuts(typedTool, legacy, global)
        setToolShortcuts("global", global)
        setToolShortcuts(typedTool, bindings)
        for (const name of new Set(names)) {
          const definition = definitions[name!]!
          const shared = sharedShortcutActions(definition)
          const keys = shared.length
            ? [...new Set(shared.flatMap((action) => global.common![action]!))]
            : ["F6"]
          expect(bindings[context]?.[name!]).toEqual(keys)
          // Split Tab/directional aliases may have separate IDs, but each emitted
          // command must still belong to the owner's proven equivalence group.
          for (const key of keys)
            expect(group.map(normalizeShortcut)).toContain(
              eventShortcut(remapShortcutKey(typedTool, context, keyForShortcut(key))),
            )
        }
      })
    }
  }
}

test("a shared direction can retain only its Vim alternative without reviving the arrow", () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { moveDown: ["j"] } }))
  setToolShortcuts("terminal", getDefaultShortcuts("terminal"))
  expect(remapShortcutKey("terminal", "sidebar", keyForShortcut("j")).name).toBe("down")
  expect(remapShortcutKey("terminal", "sidebar", keyForShortcut("Down")).name).toBe(
    "unbound-shortcut",
  )
  expect(formatShortcutHints("terminal", "sidebar", "[J/↓] Next")).toBe("[J] Next")
})

test("distinct directions and activate/cancel still conflict while modal reuse stays valid", () => {
  expect(() => validateShortcuts("global", { common: { moveUp: "j" } })).toThrow("conflict")
  expect(() => validateShortcuts("terminal", { dialog: { Enter: "Esc" } })).toThrow("conflict")
  const global = validateShortcuts("global", { common: { moveDown: "F6" } })
  expect(() => validateShortcuts("terminal", { dialog: { Esc: "F6" } }, global)).not.toThrow()
  expect(() => validateShortcuts("global", { common: { moveLeft: "Down" } })).toThrow("conflict")
})
