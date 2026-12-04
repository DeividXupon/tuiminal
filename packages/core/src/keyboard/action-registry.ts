import type { ShortcutActionContexts, ShortcutTool } from "./action-types"
import { DATABASE_SHORTCUT_ACTIONS, DATABASE_OBSOLETE_SHORTCUTS } from "./database-actions"
import { GIT_SHORTCUT_ACTIONS, GIT_OBSOLETE_SHORTCUTS } from "./git-actions"
import { HTTP_SHORTCUT_ACTIONS, HTTP_OBSOLETE_SHORTCUTS } from "./http-actions"
import { RUNNER_SHORTCUT_ACTIONS, RUNNER_OBSOLETE_SHORTCUTS } from "./runner-actions"
import { TERMINAL_SHORTCUT_ACTIONS, TERMINAL_OBSOLETE_SHORTCUTS } from "./terminal-actions"
import { applySharedActionContexts } from "./shared-action-contexts"
import { applySharedCommandContexts } from "./shared-command-contexts"
import { applySharedNavigationContexts } from "./shared-navigation-contexts"

const globalKeys = {
  database: "Alt+1",
  git: "Alt+2",
  runner: "Alt+3",
  http: "Alt+4",
  terminal: "Alt+5",
  settings: ",",
  quit: "q",
  escape: "Esc",
  interrupt: "Ctrl+c",
}

const registries: Record<ShortcutTool, ShortcutActionContexts> = {
  global: {
    common: {
      focusSearch: { defaultKeys: ["/"], dispatchKey: "/" },
      openActions: { defaultKeys: ["?"], dispatchKey: "?" },
      previousTab: { defaultKeys: ["a"], dispatchKey: "a" },
      nextTab: { defaultKeys: ["f"], dispatchKey: "f" },
      previousNestedTab: { defaultKeys: ["z"], dispatchKey: "z" },
      nextNestedTab: { defaultKeys: ["v"], dispatchKey: "v" },
      choosePane: { defaultKeys: ["m"], dispatchKey: "m" },
      moveUp: { defaultKeys: ["Up", "k"], dispatchKey: "Up" },
      moveDown: { defaultKeys: ["Down", "j"], dispatchKey: "Down" },
      moveLeft: { defaultKeys: ["Left", "h"], dispatchKey: "Left" },
      moveRight: { defaultKeys: ["Right", "l"], dispatchKey: "Right" },
      save: { defaultKeys: ["Ctrl+s"], dispatchKey: "Ctrl+s" },
      toggleMaximize: { defaultKeys: ["F10"], dispatchKey: "F10" },
      previousPage: { defaultKeys: ["PageUp"], dispatchKey: "PageUp" },
      nextPage: { defaultKeys: ["PageDown"], dispatchKey: "PageDown" },
    },
    workspace: Object.fromEntries(
      Object.entries(globalKeys).map(([action, key]) => [
        action,
        { defaultKeys: [key], dispatchKey: key },
      ]),
    ),
  },
  database: DATABASE_SHORTCUT_ACTIONS,
  git: GIT_SHORTCUT_ACTIONS,
  http: HTTP_SHORTCUT_ACTIONS,
  runner: RUNNER_SHORTCUT_ACTIONS,
  terminal: TERMINAL_SHORTCUT_ACTIONS,
}

applySharedActionContexts(registries)
applySharedCommandContexts(registries)
applySharedNavigationContexts(registries)

export function getShortcutActionDefinitions(tool: ShortcutTool): ShortcutActionContexts {
  return registries[tool]
}

const obsolete = {
  global: [],
  database: DATABASE_OBSOLETE_SHORTCUTS,
  git: GIT_OBSOLETE_SHORTCUTS,
  http: HTTP_OBSOLETE_SHORTCUTS,
  runner: RUNNER_OBSOLETE_SHORTCUTS,
  terminal: TERMINAL_OBSOLETE_SHORTCUTS,
}

export function getObsoleteShortcuts(
  tool: ShortcutTool,
): readonly { context: string; key: string }[] {
  return obsolete[tool]
}
