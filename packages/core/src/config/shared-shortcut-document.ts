import type { Document } from "yaml"
import { shortcutBindingKeys } from "../keyboard/action-migration"
import { getShortcutActionDefinitions } from "../keyboard/action-registry"
import type { ShortcutBindings, ShortcutTool } from "../keyboard/action-types"
import { normalizeShortcut } from "../keyboard/key-combination"
import { sharedShortcutActions } from "../keyboard/shared-bindings"
import { migrateShortcutDocument, removeShortcutDocumentEntries } from "./shortcut-document"
import type { DocumentMigrationResult } from "./yaml-file"

function sameKeys(first: readonly string[], second: readonly string[]) {
  return first.length === second.length && first.every((key) => second.includes(key))
}

/** Shared bindings are owned by the main file; unrelated local overrides remain usable. */
export function migrateSharedShortcutDocument(
  document: Document,
  tool: ShortcutTool,
  globalBindings: ShortcutBindings,
): DocumentMigrationResult {
  const changed = migrateShortcutDocument(document, tool)
  const source = document.toJS({ maxAliasCount: 100 }) as {
    shortcuts?: Record<string, Record<string, unknown>>
  }
  const removed: { context: string; key: string }[] = []
  const warnings: string[] = []
  for (const [context, actions] of Object.entries(getShortcutActionDefinitions(tool))) {
    for (const [action, definition] of Object.entries(actions)) {
      const shared = sharedShortcutActions(definition)
      if (!shared.length || !Object.hasOwn(source.shortcuts?.[context] ?? {}, action)) continue
      const path = `shortcuts.${context}.${action}`
      const keys = shortcutBindingKeys(source.shortcuts![context]![action], path)
      const builtIn = definition.defaultKeys.map(normalizeShortcut)
      const selected = [...new Set(shared.flatMap((name) => globalBindings.common?.[name] ?? []))]
      if (!sameKeys(keys, builtIn) && !sameKeys(keys, selected)) {
        warnings.push(
          `${path} is now controlled by ${shared.map((name) => `shortcuts.common.${name}`).join(", ")} in the main configuration file; ` +
            "the local binding is ignored, other local shortcuts remain active, and this file was left unchanged",
        )
      }
      removed.push({ context, key: action })
    }
  }
  removeShortcutDocumentEntries(document, removed)
  return { changed: changed || removed.length > 0, warnings, preserveSource: warnings.length > 0 }
}
