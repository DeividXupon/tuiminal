import type { ShortcutKey } from "../keyboard/bindings"
import { shortcutMatches } from "../keyboard/bindings"
import type { GlobalShortcutAction } from "../keyboard/action-types"
import { actionPalettePanelForKey, type ActionPalettePanel } from "./action-palette"

const commands: readonly GlobalShortcutAction[] = [
  "openActions",
  "focusSearch",
  "moveUp",
  "moveDown",
  "moveLeft",
  "moveRight",
  "previousPage",
  "nextPage",
]

export function commonPaletteCommand(key: ShortcutKey, editing: boolean) {
  const typing =
    !key.ctrl &&
    !key.meta &&
    !key.option &&
    !key.super &&
    ([...key.name].length === 1 || key.name === "space")
  if (editing && typing) return null
  return commands.find((action) => shortcutMatches("global", "common", action, key)) ?? null
}

export function paletteMoveDistance(command: GlobalShortcutAction | null, pageSize: number) {
  if (command === "moveUp") return -1
  if (command === "moveDown") return 1
  if (command === "previousPage") return -pageSize
  if (command === "nextPage") return pageSize
  return 0
}

export function palettePanelForCommand(
  command: GlobalShortcutAction | null,
  key: ShortcutKey,
  current: ActionPalettePanel,
) {
  if (command === "moveLeft") return "actions"
  if (command === "moveRight") return "side"
  return key.name === "tab"
    ? actionPalettePanelForKey(
        {
          name: key.name,
          ctrl: Boolean(key.ctrl),
          meta: Boolean(key.meta),
          option: Boolean(key.option),
          shift: Boolean(key.shift),
          super: Boolean(key.super),
        },
        current,
      )
    : null
}

export function isPaletteDialogCommand(command: GlobalShortcutAction | null) {
  return command === "openActions" || command === "focusSearch"
}
