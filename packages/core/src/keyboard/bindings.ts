import { getShortcutActionDefinitions } from "./action-registry"
import { normalizeShortcutConfiguration } from "./action-migration"
import type { ShortcutActionDefinition, ShortcutBindings, ShortcutTool } from "./action-types"
import { sharedShortcutActions, sharedShortcutKeys } from "./shared-bindings"
import { compileShortcutContext, type CompiledShortcutContext } from "./compiled-bindings"
import { formatConfiguredHints } from "./shortcut-hints"
import {
  displayShortcut,
  eventShortcut,
  keyForShortcut,
  normalizeShortcut,
  type ShortcutKey,
} from "./key-combination"
export { normalizeShortcut, type ShortcutKey } from "./key-combination"
export type { ShortcutTool, ShortcutBindings, ShortcutRef } from "./action-types"

const active = new Map<ShortcutTool, ShortcutBindings>()
const compiled = new Map<ShortcutTool, Record<string, CompiledShortcutContext>>()
const mappedEvents = new WeakMap<object, string>()
const defaultsCache = new Map<ShortcutTool, ShortcutBindings>()
const hintDefinitionsCache = new Map<string, Record<string, ShortcutActionDefinition>>()

function defaultsFor(tool: ShortcutTool): ShortcutBindings {
  const cached = defaultsCache.get(tool)
  if (cached) return cached
  const result = Object.fromEntries(
    Object.entries(getShortcutActionDefinitions(tool)).map(([context, actions]) => [
      context,
      Object.fromEntries(
        Object.entries(actions).map(([id, definition]) => [
          id,
          (tool === "global"
            ? undefined
            : sharedShortcutKeys(definition, {}, defaultsFor("global").common!)) ??
            definition.defaultKeys.map(normalizeShortcut),
        ]),
      ),
    ]),
  )
  defaultsCache.set(tool, result)
  return result
}

export function getDefaultShortcuts(tool: ShortcutTool): ShortcutBindings {
  return structuredClone(defaultsFor(tool))
}

/** Tool YAMLs contain only local actions; shared controls live in the main file. */
export function getDefaultShortcutConfiguration(tool: ShortcutTool): ShortcutBindings {
  const result = getDefaultShortcuts(tool)
  for (const [context, actions] of Object.entries(getShortcutActionDefinitions(tool)))
    for (const [action, definition] of Object.entries(actions))
      if (sharedShortcutActions(definition).length) delete result[context]![action]
  return result
}

function effectiveContext(
  tool: ShortcutTool,
  context: string,
  configured: Record<string, string[]>,
  global: ShortcutBindings = active.get("global") ?? defaultsFor("global"),
) {
  const result = { ...configured }
  for (const [action, definition] of Object.entries(
    getShortcutActionDefinitions(tool)[context] ?? {},
  )) {
    const shared = sharedShortcutKeys(
      definition,
      global.common ?? {},
      defaultsFor("global").common!,
    )
    if (shared) result[action] = shared
  }
  return result
}

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function shortcutList(value: unknown, path: string) {
  if (value === null) return []
  const values = typeof value === "string" ? [value] : value
  if (!Array.isArray(values) || values.some((item) => typeof item !== "string"))
    throw new Error(`${path}: expected a key, a list of keys, or null`)
  const result = values.map(normalizeShortcut)
  if (new Set(result).size !== result.length) throw new Error(`${path}: duplicate key`)
  return result
}

function applyContext(
  context: string,
  bindings: Record<string, string[]>,
  configured: Record<string, unknown>,
) {
  const seen = new Set<string>()
  for (const [action, keys] of Object.entries(configured)) {
    const normalized = action
    if (!Object.hasOwn(bindings, normalized))
      throw new Error(`shortcuts.${context}.${action}: unknown key`)
    if (seen.has(normalized))
      throw new Error(`shortcuts.${context}.${action}: duplicate key identity`)
    seen.add(normalized)
    bindings[normalized] = shortcutList(keys, `shortcuts.${context}.${action}`)
  }
}

function validateContextConflicts(
  context: string,
  bindings: Record<string, string[]>,
  definitions: Record<string, ShortcutActionDefinition> = {},
) {
  const owners = new Map<string, string>()
  for (const [action, keys] of Object.entries(bindings))
    for (const key of keys) {
      const previous = owners.get(key)
      if (
        previous &&
        previous !== action &&
        !sameSharedDispatch(definitions[previous], definitions[action])
      )
        throw new Error(`shortcuts.${context}: ${previous} and ${action} conflict on ${key}`)
      owners.set(key, action)
    }
}

function sameSharedDispatch(first?: ShortcutActionDefinition, second?: ShortcutActionDefinition) {
  return Boolean(
    first &&
      second &&
      normalizeShortcut(first.dispatchKey) === normalizeShortcut(second.dispatchKey) &&
      sharedShortcutActions(first).some((action) => sharedShortcutActions(second).includes(action)),
  )
}

/** Validate after filling missing defaults, so upgrades detect newly introduced collisions. */
export function validateShortcuts(
  tool: ShortcutTool,
  value: unknown,
  global: ShortcutBindings = defaultsFor("global"),
): ShortcutBindings {
  const result = getDefaultShortcuts(tool)
  if (!record(value)) throw new Error("shortcuts: expected a mapping of contexts")
  for (const [context, configured] of Object.entries(normalizeShortcutConfiguration(tool, value))) {
    if (!Object.hasOwn(result, context)) throw new Error(`shortcuts.${context}: unknown context`)
    if (!record(configured)) throw new Error(`shortcuts.${context}: expected a mapping of keys`)
    applyContext(context, result[context]!, configured)
  }
  for (const [context, bindings] of Object.entries(result)) {
    result[context] = effectiveContext(tool, context, bindings, global)
    validateContextConflicts(context, result[context]!, getShortcutActionDefinitions(tool)[context])
  }

  // Reject globally conflicting defaults before a tool's fallback could also fail.
  if (tool === "global") {
    validateContextConflicts(
      "global",
      Object.fromEntries(
        Object.entries(result).flatMap(([context, bindings]) =>
          Object.entries(bindings).map(([action, keys]) => [`${context}.${action}`, keys]),
        ),
      ),
    )
    for (const member of ["database", "git", "http", "runner", "terminal"] as const)
      for (const [context, bindings] of Object.entries(defaultsFor(member)))
        validateContextConflicts(
          `${member}.${context}`,
          effectiveContext(member, context, bindings, result),
          getShortcutActionDefinitions(member)[context],
        )
  }

  return result
}

export function setToolShortcuts(tool: ShortcutTool, bindings: ShortcutBindings) {
  active.set(tool, structuredClone(bindings))
  if (tool === "global") compiled.clear()
  else compiled.delete(tool)
}

export function getToolShortcuts(tool: ShortcutTool) {
  return structuredClone(
    Object.fromEntries(
      Object.entries(active.get(tool) ?? defaultsFor(tool)).map(([context, bindings]) => [
        context,
        effectiveContext(tool, context, bindings),
      ]),
    ),
  )
}

function binding(tool: ShortcutTool, context: string, action: string) {
  const definition = getShortcutActionDefinitions(tool)[context]?.[action]
  const shared =
    definition &&
    sharedShortcutKeys(
      definition,
      active.get("global")?.common ?? {},
      defaultsFor("global").common!,
    )
  if (shared) return shared
  const defaults = defaultsFor(tool)
  return active.get(tool)?.[context]?.[action] ?? defaults[context]?.[action]
}

function compiledContext(tool: ShortcutTool, context: string) {
  let contexts = compiled.get(tool)
  if (!contexts) {
    contexts = Object.fromEntries(
      Object.entries(getShortcutActionDefinitions(tool)).map(([name, actions]) => [
        name,
        compileShortcutContext(
          actions,
          effectiveContext(tool, name, active.get(tool)?.[name] ?? defaultsFor(tool)[name] ?? {}),
          name,
          defaultsFor(tool)[name] ?? {},
        ),
      ]),
    )
    compiled.set(tool, contexts)
  }
  return contexts[context] ?? { identities: new Set<string>(), targets: new Map<string, string>() }
}

function contextualPhysical(bindings: CompiledShortcutContext, event: string) {
  const unshifted =
    event.startsWith("Shift+") && [...event.slice(6)].length === 1 ? event.slice(6) : event
  return bindings.identities.has(event) || bindings.targets.has(event) ? event : unshifted
}

export function shortcutMatches(
  tool: ShortcutTool,
  context: string,
  action: string,
  key: ShortcutKey,
  options: { allowShiftAlias?: boolean } = {},
) {
  const bindings = compiledContext(tool, context)
  const physical = eventShortcut(key)
  const allowShiftAlias =
    options.allowShiftAlias !== false &&
    (tool !== "global" || (physical.startsWith("Shift+") && [...physical.slice(6)].length === 1))
  return (
    binding(tool, context, action)?.includes(
      allowShiftAlias ? contextualPhysical(bindings, physical) : physical,
    ) ?? false
  )
}

export function shortcutLabel(tool: ShortcutTool, context: string, action: string) {
  const keys = binding(tool, context, action) ?? []
  return keys.length ? `[${keys.map(displayShortcut).join("/")}]` : ""
}

/** Never mutate the input event: native text editors and PTYs keep the original bytes. */
export function remapShortcutKey<T extends ShortcutKey>(
  tool: ShortcutTool,
  context: string,
  key: T,
): T {
  const scopeId = `${tool}:${context}`
  if (mappedEvents.get(key) === scopeId) return key
  if (!active.has(tool) && !active.has("global")) return key
  const configured = compiledContext(tool, context)
  const event = eventShortcut(key)
  const candidate = contextualPhysical(configured, event)
  const physical =
    configured.identities.has(candidate) || configured.targets.has(candidate) ? candidate : event
  const target = configured.targets.get(physical)
  if (
    (target === physical && event === physical) ||
    (!target && !configured.identities.has(physical))
  )
    return key
  if (event !== physical && target === physical && configured.targets.get(event) === undefined)
    return key
  const fields = target ? keyForShortcut(target) : keyForShortcut("F24")
  if (!target) {
    fields.name = "unbound-shortcut"
    fields.sequence = ""
    fields.raw = ""
  }
  const mapped = new Proxy(key, {
    get(original, property) {
      if (Object.hasOwn(fields, property)) return fields[property as keyof ShortcutKey]
      const value = Reflect.get(original, property, original)
      return typeof value === "function" ? value.bind(original) : value
    },
  })
  mappedEvents.set(mapped, scopeId)
  return mapped
}

export function formatShortcutHints(tool: ShortcutTool, context: string, text: string) {
  const id = `${tool}:${context}`
  let definitions = hintDefinitionsCache.get(id)
  if (!definitions) {
    definitions = Object.fromEntries(
      Object.entries(getShortcutActionDefinitions(tool)[context] ?? {}).map(
        ([action, definition]) => [
          action,
          {
            ...definition,
            hintDefaultKeys: defaultsFor(tool)[context]?.[action] ?? definition.defaultKeys,
          },
        ],
      ),
    )
    hintDefinitionsCache.set(id, definitions)
  }
  return formatConfiguredHints(
    definitions,
    effectiveContext(
      tool,
      context,
      active.get(tool)?.[context] ?? defaultsFor(tool)[context] ?? {},
    ),
    text,
  )
}
