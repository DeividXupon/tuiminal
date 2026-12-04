import { getObsoleteShortcuts, getShortcutActionDefinitions } from "./action-registry"
import type { ShortcutBindings, ShortcutTool } from "./action-types"
import { TOOL_SHORTCUT_KEYS } from "./defaults"
import { normalizeShortcut } from "./key-combination"

export type LegacyShortcutSource = { context: string; key: string }
export type ShortcutMigrationMove = {
  context: string
  action: string
  sources: LegacyShortcutSource[]
  value: string[]
}
type Target = {
  context: string
  action: string
  sources: readonly LegacyShortcutSource[]
  removedDefaultKeys?: readonly string[]
  defaultKeyReplacements?: Readonly<Record<string, string>>
}
type LegacyEntry = LegacyShortcutSource & { value: string[] }

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value))
}

export function shortcutBindingKeys(value: unknown, path: string): string[] {
  if (value === null) return []
  const values = typeof value === "string" ? [value] : value
  if (!Array.isArray(values) || values.some((item) => typeof item !== "string"))
    throw new Error(`${path}: expected a key, a list of keys, or null`)
  const result = values.map(normalizeShortcut)
  if (new Set(result).size !== result.length) throw new Error(`${path}: duplicate key`)
  return result
}

function identity(context: string, key: string) {
  return `${context}\0${key}`
}

function sourceIdentity(source: LegacyShortcutSource) {
  return identity(source.context, normalizeShortcut(source.key))
}

function migrationTargets(tool: ShortcutTool) {
  const definitions = getShortcutActionDefinitions(tool)
  const targets = new Map<string, Target>()
  const legacy = new Map<string, Target[]>()
  for (const [context, actions] of Object.entries(definitions)) {
    for (const [action, definition] of Object.entries(actions)) {
      const target: Target = {
        context,
        action,
        sources: definition.legacy ?? [],
        ...(definition.removedDefaultKeys
          ? { removedDefaultKeys: definition.removedDefaultKeys }
          : {}),
        ...(definition.defaultKeyReplacements
          ? { defaultKeyReplacements: definition.defaultKeyReplacements }
          : {}),
      }
      targets.set(identity(context, action), target)
      for (const source of target.sources) {
        const id = sourceIdentity(source)
        const owners = legacy.get(id) ?? []
        owners.push(target)
        legacy.set(id, owners)
      }
    }
  }
  return { definitions, targets, legacy }
}

function legacyDefault(tool: ShortcutTool, source: LegacyShortcutSource): string[] {
  const key = normalizeShortcut(source.key)
  const keys = TOOL_SHORTCUT_KEYS[tool]?.[source.context] ?? []
  return keys.some((candidate) => normalizeShortcut(candidate) === key) ? [key] : []
}

function sameKeys(first: readonly string[], second: readonly string[]) {
  return first.length === second.length && first.every((key) => second.includes(key))
}

function updatedDefaultKeys(target: Target, keys: string[]) {
  const retired = new Set(target.removedDefaultKeys?.map(normalizeShortcut))
  const replacements = new Map(
    Object.entries(target.defaultKeyReplacements ?? {}).map(([from, to]) => [
      normalizeShortcut(from),
      normalizeShortcut(to),
    ]),
  )
  return [
    ...new Set(keys.filter((key) => !retired.has(key)).map((key) => replacements.get(key) ?? key)),
  ]
}

function migratedValue(tool: ShortcutTool, target: Target, entries: Map<string, LegacyEntry>) {
  const effective = target.sources.map((source) => ({
    source,
    defaults: legacyDefault(tool, source),
    value: entries.get(sourceIdentity(source))?.value ?? legacyDefault(tool, source),
  }))
  if (tool === "git" && target.context === "workspace" && target.action === "toggleCompare") {
    const customized = effective.filter(({ value, defaults }) => !sameKeys(value, defaults))
    const selected = customized[0]?.value ?? effective[0]?.value ?? ["c"]
    if (customized.some(({ value }) => !sameKeys(value, selected)))
      throw new Error(
        "shortcuts.workspace.toggleCompare: workspace.c and compare.c have incompatible custom bindings",
      )
    return [...selected]
  }
  return [...new Set(effective.flatMap(({ value }) => value))]
}

type MigrationState = {
  bindings: ShortcutBindings
  entries: Map<string, LegacyEntry>
  affected: Set<Target>
  removed: LegacyShortcutSource[]
  rewritten: ShortcutMigrationMove[]
}

function assignBinding(
  bindings: ShortcutBindings,
  context: string,
  action: string,
  keys: string[],
) {
  bindings[context] ??= {}
  bindings[context][action] = keys
}

function readEntry(
  index: ReturnType<typeof migrationTargets>,
  obsolete: Set<string>,
  state: MigrationState,
  context: string,
  action: string,
  keys: unknown,
) {
  const path = `shortcuts.${context}.${action}`
  const parsed = shortcutBindingKeys(keys, path)
  const named = index.targets.get(identity(context, action))
  if (named) {
    const retained = updatedDefaultKeys(named, parsed)
    assignBinding(state.bindings, context, action, retained)
    if (!sameKeys(retained, parsed))
      state.rewritten.push({
        context,
        action,
        sources: [{ context, key: action }],
        value: retained,
      })
    return
  }
  let normalized: string
  try {
    normalized = normalizeShortcut(action)
  } catch {
    throw new Error(`${path}: unknown key`)
  }
  const id = identity(context, normalized)
  const owners = index.legacy.get(id)
  if (state.entries.has(id)) throw new Error(`${path}: duplicate key identity`)
  state.entries.set(id, { context, key: action, value: parsed })
  if (!owners && obsolete.has(id)) {
    if (parsed.length && !sameKeys(parsed, [normalized]))
      throw new Error(
        `${path}: obsolete shortcut has a custom binding; remove it or choose a named action`,
      )
    state.removed.push({ context, key: action })
    return
  }
  if (!owners) throw new Error(`${path}: unknown key`)
  for (const target of owners) state.affected.add(target)
}

function readConfiguration(tool: ShortcutTool, value: unknown): MigrationState {
  if (!record(value)) throw new Error("shortcuts: expected a mapping of contexts")
  const index = migrationTargets(tool)
  const state: MigrationState = {
    bindings: {},
    entries: new Map(),
    affected: new Set(),
    removed: [],
    rewritten: [],
  }
  const obsolete = new Set(getObsoleteShortcuts(tool).map(sourceIdentity))
  const legacyContexts = new Set(
    [...index.legacy.values()].flatMap((owners) =>
      owners.flatMap((owner) => owner.sources.map((source) => source.context)),
    ),
  )
  for (const [context, configured] of Object.entries(value)) {
    if (!Object.hasOwn(index.definitions, context) && !legacyContexts.has(context))
      throw new Error(`shortcuts.${context}: unknown context`)
    if (!record(configured)) throw new Error(`shortcuts.${context}: expected a mapping of keys`)
    for (const [action, keys] of Object.entries(configured))
      readEntry(index, obsolete, state, context, action, keys)
  }
  return state
}

/** Preserve the old effective bindings before filling any new-format defaults. */
export function planShortcutMigration(tool: ShortcutTool, value: unknown) {
  const { bindings, entries, affected, removed, rewritten } = readConfiguration(tool, value)
  const moves: ShortcutMigrationMove[] = [...rewritten]
  for (const target of affected) {
    if (Object.hasOwn(bindings[target.context] ?? {}, target.action))
      throw new Error(
        `shortcuts.${target.context}.${target.action}: duplicate legacy and named action`,
      )
    const migrated = updatedDefaultKeys(target, migratedValue(tool, target, entries))
    assignBinding(bindings, target.context, target.action, migrated)
    moves.push({
      context: target.context,
      action: target.action,
      sources: target.sources.flatMap((source) => {
        const present = entries.get(sourceIdentity(source))
        return present ? [{ context: present.context, key: present.key }] : []
      }),
      value: migrated,
    })
  }
  return { bindings, moves, removed }
}

export function normalizeShortcutConfiguration(
  tool: ShortcutTool,
  value: unknown,
): ShortcutBindings {
  return planShortcutMigration(tool, value).bindings
}
