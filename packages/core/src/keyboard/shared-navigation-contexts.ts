import type {
  GlobalShortcutAction,
  ShortcutActionContexts,
  ShortcutActionDefinition,
  ShortcutTool,
} from "./action-types"
import { normalizeShortcut } from "./key-combination"

type Registries = Record<ShortcutTool, ShortcutActionContexts>
type Navigation = { action: GlobalShortcutAction; arrow: string; keys: readonly string[] }
const DIRECTIONS: readonly Navigation[] = [
  { action: "moveUp", arrow: "Up", keys: ["Up", "k"] },
  { action: "moveDown", arrow: "Down", keys: ["Down", "j"] },
  { action: "moveLeft", arrow: "Left", keys: ["Left", "h"] },
  { action: "moveRight", arrow: "Right", keys: ["Right", "l"] },
]
const PAGES: readonly Navigation[] = [
  { action: "previousPage", arrow: "PageUp", keys: ["PageUp"] },
  { action: "nextPage", arrow: "PageDown", keys: ["PageDown"] },
]

function sharedNavigation(definition: ShortcutActionDefinition, groups: readonly Navigation[]) {
  if (groups.length === 1) {
    definition.globalAction = groups[0]!.action
    definition.dispatchKey = groups[0]!.arrow
  } else {
    definition.globalActions = groups.map(({ action }) => action)
    definition.dispatchKey = groups[0]!.arrow
  }
}

/** Keep activation/cancellation/Tab aliases separate from globally owned movement. */
function splitNavigation(
  actions: Record<string, ShortcutActionDefinition>,
  definition: ShortcutActionDefinition,
  groups: readonly Navigation[],
  local: string[],
) {
  const removed = definition.defaultKeys.filter((key) => !local.includes(key))
  const legacy = definition.legacy ?? []
  definition.defaultKeys = local
  definition.removedDefaultKeys = [...(definition.removedDefaultKeys ?? []), ...removed]
  definition.legacy = legacy.filter(({ key }) => !removed.includes(normalizeShortcut(key)))
  // A formerly combined action may have dispatched a removed directional key.
  definition.dispatchKey = local[0]!
  for (const group of groups) {
    const id = Object.hasOwn(actions, group.action) ? `${group.action}Navigation` : group.action
    const keys = removed.filter((key) => group.keys.includes(key))
    actions[id] = {
      defaultKeys: keys,
      dispatchKey: group.arrow,
      globalAction: group.action,
      legacy: legacy.filter(({ key }) => keys.includes(normalizeShortcut(key))),
    }
  }
}

function contextNavigation(
  tool: ShortcutTool,
  context: string,
  actions: Record<string, ShortcutActionDefinition>,
) {
  const present = new Set(Object.values(actions).flatMap(({ defaultKeys }) => [...defaultKeys]))
  const groups = [...DIRECTIONS, ...PAGES].filter(({ arrow }) => {
    // Without results these are native editor cursor keys, and L clears the query.
    if (tool === "database" && context === "query" && ["Left", "Right"].includes(arrow))
      return false
    return present.has(arrow)
  })
  for (const definition of Object.values(actions)) {
    const matching = groups.filter(({ keys }) =>
      definition.defaultKeys.some((key) => keys.includes(key)),
    )
    if (!matching.length) continue
    const covered = new Set(matching.flatMap(({ keys }) => [...keys]))
    const local = definition.defaultKeys.filter((key) => !covered.has(key))
    if (local.length) splitNavigation(actions, definition, matching, local)
    else sharedNavigation(definition, matching)
  }
}

function addNativePages(registries: Registries) {
  const contexts: Partial<Record<ShortcutTool, readonly string[]>> = {
    git: ["diffs", "history", "partial-stage", "compare", "pull-request-diff", "console"],
    database: ["workspace", "query-results"],
    http: ["request", "response", "navigation", "collection-settings"],
    runner: [
      "workspace",
      "workspace-unavailable",
      "workspace-multi",
      "workspace-unavailable-multi",
      "workspace-list",
      "workspace-multi-list",
      "configuration",
    ],
    terminal: ["live-diff", "agent-message-history", "remote-sync", "remote-sync-progress"],
  }
  for (const [tool, names] of Object.entries(contexts)) {
    for (const context of names) {
      const actions = registries[tool as ShortcutTool][context]!
      for (const { action, arrow } of PAGES) {
        if (
          Object.values(actions).some(
            (definition) =>
              definition.globalAction === action || definition.globalActions?.includes(action),
          )
        )
          continue
        actions[action] = { defaultKeys: [arrow], dispatchKey: arrow, globalAction: action }
      }
    }
  }
}

/** Only contexts with an actual directional owner receive the shared Vim alternatives. */
export function applySharedNavigationContexts(registries: Registries): void {
  registries.database["pane-selection"] = {
    cancel: { defaultKeys: ["Esc"], dispatchKey: "Esc" },
    activate: { defaultKeys: ["Enter"], dispatchKey: "Enter" },
    choosePane: { defaultKeys: ["m"], dispatchKey: "m", globalAction: "choosePane" },
    ...Object.fromEntries(
      DIRECTIONS.map(({ action, arrow, keys }) => [
        action,
        { defaultKeys: keys, dispatchKey: arrow, globalAction: action },
      ]),
    ),
  }
  const selectLocal = registries.http["source-picker"]!.selectLocal!
  selectLocal.defaultKeys = ["Ctrl+l"]
  selectLocal.defaultKeyReplacements = { l: "Ctrl+l" }
  for (const [tool, contexts] of Object.entries(registries)) {
    if (tool === "global") continue
    for (const [context, actions] of Object.entries(contexts))
      contextNavigation(tool as ShortcutTool, context, actions)
  }
  // H previously had an unrelated port command after pane navigation fell through.
  for (const context of [
    "workspace",
    "workspace-unavailable",
    "workspace-multi",
    "workspace-unavailable-multi",
    "workspace-list",
    "workspace-multi-list",
  ])
    registries.runner[context]!.sendPortToHttp = { defaultKeys: ["Ctrl+o"], dispatchKey: "Ctrl+o" }
  addNativePages(registries)
}
