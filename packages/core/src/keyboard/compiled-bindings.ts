import type { ShortcutActionDefinition } from "./action-types"
import { normalizeShortcut } from "./key-combination"

export type CompiledShortcutContext = {
  identities: Set<string>
  targets: Map<string, string>
}

/** Public semantic names never become synthetic terminal key names. */
export function compileShortcutContext(
  definitions: Record<string, ShortcutActionDefinition>,
  bindings: Record<string, string[]>,
  context: string,
  defaults: Record<string, string[]> = {},
): CompiledShortcutContext {
  const identities = new Set<string>()
  const targets = new Map<string, string>()
  for (const [action, definition] of Object.entries(definitions)) {
    const dispatch = normalizeShortcut(definition.dispatchKey)
    identities.add(dispatch)
    for (const key of definition.defaultKeys) identities.add(normalizeShortcut(key))
    for (const key of defaults[action] ?? []) identities.add(normalizeShortcut(key))
    for (const legacy of definition.legacy ?? [])
      if (legacy.context === context) identities.add(normalizeShortcut(legacy.key))
    for (const key of bindings[action] ?? definition.defaultKeys)
      targets.set(normalizeShortcut(key), dispatch)
  }
  return { identities, targets }
}
