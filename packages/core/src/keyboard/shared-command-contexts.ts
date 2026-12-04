import type {
  GlobalShortcutAction,
  ShortcutActionContexts,
  ShortcutActionDefinition,
  ShortcutTool,
} from "./action-types"

type Registries = Record<ShortcutTool, ShortcutActionContexts>

function sharedCommand(
  action: string,
  definition: ShortcutActionDefinition,
): GlobalShortcutAction | null {
  if (action === "choosePane") return "choosePane"
  if (definition.defaultKeys.includes("Ctrl+s") && (action === "save" || action.startsWith("save")))
    return "save"
  if (
    definition.defaultKeys.includes("F10") &&
    ["toggleMaximize", "toggleExpanded"].includes(action)
  )
    return "toggleMaximize"
  if (["previousPage", "pageUp"].includes(action) && definition.defaultKeys.length === 1)
    return "previousPage"
  if (["nextPage", "pageDown"].includes(action) && definition.defaultKeys.length === 1)
    return "nextPage"
  return null
}

/** Commands are shared by meaning; submitting or applying changes remains a local action. */
export function applySharedCommandContexts(registries: Registries): void {
  for (const context of ["workspace", "query", "query-editor", "query-results"])
    registries.database[context]!.choosePane = {
      defaultKeys: ["m"],
      dispatchKey: "m",
      globalAction: "choosePane",
    }
  const paneSelection = registries.git["pane-selection"]!
  paneSelection.close!.defaultKeys = ["Esc"]
  paneSelection.close!.removedDefaultKeys = ["m"]
  paneSelection.close!.legacy = [{ context: "diffs", key: "Esc" }]
  paneSelection.toggleSelection = {
    defaultKeys: ["m"],
    dispatchKey: "m",
    globalAction: "choosePane",
    legacy: [{ context: "diffs", key: "m" }],
  }
  for (const [tool, contexts] of Object.entries(registries)) {
    if (tool === "global") continue
    for (const actions of Object.values(contexts))
      for (const [action, definition] of Object.entries(actions)) {
        const globalAction = sharedCommand(action, definition)
        if (globalAction) definition.globalAction = globalAction
      }
  }
}
