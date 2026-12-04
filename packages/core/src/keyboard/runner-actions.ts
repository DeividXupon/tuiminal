import type { ShortcutActionContexts } from "./action-types"
import { CONTROL_ACTION_NAMES, namedShortcutContext } from "./named-actions"
import { RUNNER_SHORTCUT_KEYS } from "./runner-defaults"

// This historical entry has no workspace, palette, or native control handler.
export const RUNNER_OBSOLETE_SHORTCUTS = [{ context: "workspace", key: "r" }] as const

const definitions: Record<string, Record<string, string>> = {
  workspace: {
    ...CONTROL_ACTION_NAMES,
    a: "openActions",
    "?": "showActions",
    f: "filterLogs",
    m: "choosePane",
    z: "toggleZoom",
    n: "chooseProject",
    s: "toggleHistory",
    c: "clearLogs",
    o: "openPortUrl",
    e: "cycleEnvironment",
    p: "toggleProcessList",
    t: "toggleTimestamps",
    x: "closeProject",
    y: "copyLogs",
    u: "copyPortUrl",
    i: "focusProcessInput",
    v: "cycleLogStream",
    d: "refreshCommands",
    q: "closeProjectPicker",
    "/": "focusCommandInput",
    Enter: "activateCommand",
    Space: "toggleCommand",
    "1": "selectProject1",
    "2": "selectProject2",
    "3": "selectProject3",
    "4": "selectProject4",
    "[": "previousExecution",
    "]": "nextExecution",
    "Shift+a": "openActionsInMultiView",
    "Shift+f": "filterLogsInMultiView",
    "Shift+m": "toggleMultiView",
    "Ctrl+m": "toggleMultiView",
    "Ctrl+s": "saveCommand",
    "Ctrl+x": "exportLogs",
    "Ctrl+y": "openConfiguration",
  },
  configuration: {
    ...CONTROL_ACTION_NAMES,
    Esc: "close",
    Enter: "editSelection",
    "Ctrl+y": "editConfiguration",
    "Ctrl+n": "newCommand",
    "Ctrl+f": "newFlow",
    "Ctrl+r": "runFlow",
    "Ctrl+k": "stopFlow",
    "Ctrl+t": "restartFlow",
  },
  "configuration-editor": {
    Esc: "back",
    Enter: "insertNewline",
    Tab: "indent",
    "Ctrl+s": "saveConfiguration",
    "Ctrl+Space": "showCompletions",
    "Ctrl+j": "nextCompletion",
    "Ctrl+k": "previousCompletion",
  },
  "save-command-modal": {
    Esc: "cancel",
    Enter: "submitName",
    "Ctrl+s": "saveCommand",
    "Ctrl+p": "toggleInteractive",
  },
  "autostart-trust-modal": {
    Up: "scrollUp",
    Down: "scrollDown",
    Esc: "cancel",
    n: "cancel",
    Enter: "approveAutostart",
    y: "approveAutostart",
  },
}

export const RUNNER_SHORTCUT_ACTIONS: ShortcutActionContexts = Object.fromEntries(
  Object.entries(RUNNER_SHORTCUT_KEYS).map(([context, keys]) => [
    context,
    namedShortcutContext(
      context,
      keys.filter(
        (key) =>
          !RUNNER_OBSOLETE_SHORTCUTS.some((slot) => slot.context === context && slot.key === key),
      ),
      definitions[context]!,
    ),
  ]),
)

RUNNER_SHORTCUT_ACTIONS["workspace-unavailable"] = namedShortcutContext(
  "workspace",
  RUNNER_SHORTCUT_KEYS.workspace.filter((key) => key !== "r"),
  { ...definitions.workspace!, p: "openProjectPicker" },
)

for (const unavailable of [false, true]) {
  RUNNER_SHORTCUT_ACTIONS[unavailable ? "workspace-unavailable-multi" : "workspace-multi"] =
    namedShortcutContext(
      "workspace",
      RUNNER_SHORTCUT_KEYS.workspace.filter((key) => key !== "r"),
      {
        ...definitions.workspace!,
        p: unavailable ? "openProjectPicker" : "toggleProcessList",
      },
    )
}

for (const context of ["workspace", "workspace-multi"]) {
  RUNNER_SHORTCUT_ACTIONS[`${context}-list`] = namedShortcutContext(
    "workspace",
    RUNNER_SHORTCUT_KEYS.workspace.filter((key) => key !== "r"),
    { ...definitions.workspace!, a: "previousCategory", f: "nextCategory" },
  )
}

RUNNER_SHORTCUT_ACTIONS["project-picker"] = namedShortcutContext(
  "workspace",
  ["Esc", "q", "Enter", "Tab", "Up", "Down", "j", "k", "/"],
  {
    Esc: "close",
    q: "close",
    Enter: "selectProject",
    Tab: "nextField",
    Up: "moveUp",
    k: "moveUp",
    Down: "moveDown",
    j: "moveDown",
    "/": "focusSearch",
  },
)
