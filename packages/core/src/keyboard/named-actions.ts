import type { ShortcutActionDefinition } from "./action-types"
import { normalizeShortcut } from "./key-combination"

/** Names are explicit: adding a legacy key without naming its behavior fails closed. */
export function namedShortcutContext(
  context: string,
  keys: readonly string[],
  names: Readonly<Record<string, string>>,
): Record<string, ShortcutActionDefinition> {
  const actions: Record<string, ShortcutActionDefinition> = {}
  for (const original of keys) {
    const key = normalizeShortcut(original)
    const name = names[key]
    if (!name || !/^[a-z][a-zA-Z0-9]*$/.test(name))
      throw new Error(`Missing semantic shortcut name for ${context}.${key}`)
    const previous = actions[name]
    if (previous?.defaultKeys.includes(key)) continue
    actions[name] = {
      defaultKeys: [...(previous?.defaultKeys ?? []), key],
      dispatchKey: previous?.dispatchKey ?? key,
      legacy: [...(previous?.legacy ?? []), { context, key }],
    }
  }
  return actions
}

/** Native navigation remains separate from letter commands unless an owner proves equivalence. */
export const CONTROL_ACTION_NAMES = {
  Esc: "back",
  Enter: "activate",
  Tab: "nextField",
  "Shift+Tab": "previousField",
  Up: "moveUp",
  Down: "moveDown",
  Left: "moveLeft",
  Right: "moveRight",
  j: "nextItem",
  k: "previousItem",
  h: "previousPane",
  l: "nextPane",
  Home: "firstItem",
  End: "lastItem",
  PageUp: "previousPage",
  PageDown: "nextPage",
  Space: "toggleSelection",
  Backspace: "removePrevious",
  Delete: "deleteSelection",
  "/": "focusSearch",
  "?": "openActions",
} as const
