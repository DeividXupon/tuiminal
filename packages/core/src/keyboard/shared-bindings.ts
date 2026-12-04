import type { ShortcutActionDefinition } from "./action-types"

export function sharedShortcutActions(definition: ShortcutActionDefinition) {
  return definition.globalAction ? [definition.globalAction] : (definition.globalActions ?? [])
}

export function sharedShortcutKeys(
  definition: ShortcutActionDefinition,
  common: Record<string, string[]>,
  defaults: Record<string, string[]>,
) {
  const actions = sharedShortcutActions(definition)
  return actions.length
    ? [...new Set(actions.flatMap((action) => common[action] ?? defaults[action] ?? []))]
    : undefined
}
