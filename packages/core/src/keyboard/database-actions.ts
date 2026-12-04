import type { ShortcutActionContexts } from "./action-types"
import { DATABASE_SHORTCUT_KEYS } from "./database-defaults"
import { CONTROL_ACTION_NAMES, namedShortcutContext } from "./named-actions"

export const DATABASE_OBSOLETE_SHORTCUTS: readonly { context: string; key: string }[] = []

const list = { ...CONTROL_ACTION_NAMES, j: "moveDown", k: "moveUp" }
const definitions: Record<string, Record<string, string>> = {
  workspace: {
    ...CONTROL_ACTION_NAMES,
    c: "openConnections",
    w: "openQuery",
    d: "stageDeleteRows",
    e: "editCell",
    g: "toggleSchemaDiagram",
    i: "toggleInspector",
    o: "cycleSort",
    r: "refresh",
    s: "searchTableData",
    u: "undoChanges",
    v: "toggleSensitiveData",
    x: "exportSelectedRows",
    "1": "showData",
    "2": "showColumns",
    "3": "showIndexes",
    "4": "showSchema",
    "[": "previousPane",
    "]": "nextPane",
    h: "previousColumn",
    l: "nextColumn",
    "Ctrl+a": "newRow",
    "Ctrl+s": "reviewChanges",
    "Ctrl+Left": "previousPane",
    "Ctrl+Right": "nextPane",
    "Shift+Left": "previousPane",
    "Shift+Right": "nextPane",
    "Alt+Left": "previousPane",
    "Alt+Right": "nextPane",
  },
  query: {
    ...CONTROL_ACTION_NAMES,
    a: "focusEditor",
    d: "stageDeleteRows",
    e: "editResultCell",
    i: "toggleInspector",
    u: "undoChanges",
    v: "toggleSensitiveData",
    x: "exportSelectedRows",
    h: "previousColumn",
    l: "clearQuery",
    "1": "selectQuery1",
    "2": "selectQuery2",
    "3": "selectQuery3",
    "4": "selectQuery4",
    "5": "selectQuery5",
    "6": "selectQuery6",
    "Ctrl+a": "runQuery",
    "Ctrl+f": "openFavorites",
    "Ctrl+n": "newQuery",
    "Ctrl+s": "saveQuery",
    "Ctrl+w": "closeQuery",
    "Ctrl+x": "cancelQuery",
    "Ctrl+Up": "growEditor",
    "Ctrl+Down": "shrinkEditor",
    "Ctrl+Space": "showCompletions",
    "Ctrl+@": "showCompletions",
    "Alt+Left": "previousQuery",
    "Alt+Right": "nextQuery",
    F10: "toggleMaximize",
  },
  "cell-editor": { Esc: "cancel", Enter: "applyValue", "Ctrl+n": "toggleNull" },
  "batch-export-modal": {
    Esc: "cancel",
    Enter: "copyExport",
    c: "copyExport",
    s: "saveExport",
    "1": "selectCsv",
    "2": "selectTsv",
    "3": "selectJson",
  },
  "query-favorites-modal": {
    ...list,
    Esc: "close",
    Enter: "loadFavorite",
    d: "deleteFavorite",
    Delete: "deleteFavorite",
    "Ctrl+s": "saveFavorite",
  },
  "query-history-modal": {
    ...list,
    Esc: "close",
    Enter: "rerunQuery",
    s: "toggleReadQueries",
    v: "toggleSensitiveData",
    d: "deleteHistory",
    y: "confirmDeletion",
  },
  "connection-modal": {
    ...CONTROL_ACTION_NAMES,
    Esc: "back",
    Enter: "selectConnection",
    c: "newConnection",
    n: "newConnection",
    e: "editConnection",
    x: "deleteConnection",
    Delete: "deleteConnection",
    "Ctrl+k": "toggleCredentialSource",
    "Ctrl+r": "testConnection",
    "Ctrl+s": "saveConnection",
    "Ctrl+t": "toggleTls",
    "Ctrl+w": "toggleWrites",
  },
  "table-search-modal": {
    Esc: "cancel",
    Enter: "focusSearchValue",
    "Ctrl+l": "clearSearch",
    "Ctrl+s": "applySearch",
  },
  "changes-modal": {
    ...list,
    Esc: "cancel",
    Enter: "toggleChange",
    Space: "toggleChange",
    a: "toggleAllChanges",
    "Ctrl+s": "applyChanges",
  },
}

export const DATABASE_SHORTCUT_ACTIONS: ShortcutActionContexts = Object.fromEntries(
  Object.entries(DATABASE_SHORTCUT_KEYS).map(([context, keys]) => [
    context,
    namedShortcutContext(context, keys, definitions[context]!),
  ]),
)

DATABASE_SHORTCUT_ACTIONS["query-editor"] = namedShortcutContext(
  "query",
  DATABASE_SHORTCUT_KEYS.query,
  { ...definitions.query!, l: "nextColumn" },
)
DATABASE_SHORTCUT_ACTIONS["query-results"] = namedShortcutContext(
  "query",
  DATABASE_SHORTCUT_KEYS.query,
  { ...definitions.query!, l: "nextColumn", "Ctrl+s": "reviewChanges", "Ctrl+a": "newRow" },
)

// These strips already handle A/F, but their directional actions were missing
// from the configurable registry.
Object.assign(DATABASE_SHORTCUT_ACTIONS.workspace!, {
  previousTable: { defaultKeys: ["a"], dispatchKey: "a" },
  nextTable: { defaultKeys: ["f"], dispatchKey: "f" },
})
Object.assign(DATABASE_SHORTCUT_ACTIONS["connection-modal"]!, {
  previousDriver: { defaultKeys: ["a"], dispatchKey: "a" },
  nextDriver: { defaultKeys: ["f"], dispatchKey: "f" },
})
