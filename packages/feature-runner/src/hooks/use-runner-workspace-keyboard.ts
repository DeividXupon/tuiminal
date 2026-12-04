import {
  EmbeddedTerminalRenderable,
  InputRenderable,
  TextareaRenderable,
  SelectRenderable,
  type KeyEvent,
  type Renderable,
} from "@opentui/core"
import { useKeyboard, useRenderer } from "@opentui/react"
import { useShortcutKeyHandler } from "@xupon/tuiminal-core/keyboard/react"
import { isActionPaletteKey } from "@xupon/tuiminal-core/ui/action-palette"
import type { RefObject } from "react"
import type { RunnerFocusPane } from "../model/navigation"
import type { ProjectPickerMode } from "../model/workspace"

type Options = {
  active: boolean
  blocked: boolean
  shortcutContext: string
  pickerMode: ProjectPickerMode
  focusPane: RunnerFocusPane
  grid: boolean
  zoomed: boolean
  historyExpanded: boolean
  logFilterOpen: boolean
  projectUnavailable: boolean
  manualInputRef: RefObject<InputRenderable | null>
  processInputRef: RefObject<InputRenderable | null>
  projectSearchRef: RefObject<InputRenderable | null>
  projectListRef: RefObject<SelectRenderable | null>
  directoryListRef: RefObject<SelectRenderable | null>
  focusCommands: () => void
  focusLog: () => void
  closeFilter: () => void
  openFilter: () => void
  closePicker: () => void
  openPicker: () => unknown
  openSave: () => void
  openActions: () => void
  openConfiguration: () => void
  toggleView: () => void
  toggleZoom: () => void
  toggleHistory: () => void
  chooseBox: () => void
  cycleCategory: (direction: number) => void
  cycleGrid: (direction: number) => void
  switchProject: (index: number) => void
  closeProject: () => void
  focusManual: () => void
  actions: Record<string, () => unknown>
}

type Action = (() => unknown) | undefined
function invoke(key: KeyEvent, action: Action) {
  if (!action) return
  key.preventDefault()
  key.stopPropagation()
  action()
}
function leaveInput(o: Options, focused: Renderable) {
  focused.blur()
  if (focused.id === "runner-log-filter") o.closeFilter()
  else if (focused.id === "runner-process-input") o.focusLog()
  else if (focused.id === "runner-project-search") {
    const ref = o.pickerMode === "directories" ? o.directoryListRef : o.projectListRef
    ref.current?.focus()
  } else o.focusCommands()
}
function inputKey(o: Options, key: KeyEvent, focused: Renderable) {
  if (focused.id === "runner-command-input" && key.ctrl && key.name === "s") invoke(key, o.openSave)
  else if (key.name === "escape") invoke(key, () => leaveInput(o, focused))
}
function closeContext(o: Options) {
  if (o.logFilterOpen) o.closeFilter()
  else if (o.historyExpanded) o.toggleHistory()
  else if (o.zoomed) o.toggleZoom()
  else o.focusCommands()
}
function paneAction(o: Options, key: KeyEvent, focused: Renderable | null): Action {
  const name = key.name
  if (o.focusPane === "commands") {
    if (name === "a" || name === "f") return () => o.cycleCategory(name === "a" ? -1 : 1)
    if (["right", "l", "tab"].includes(name)) return o.focusLog
    return undefined
  }
  if (["left", "h", "tab"].includes(name)) return o.focusCommands
  if (name === "a") return o.openActions
  if (name === "f") return o.openFilter
  if (o.grid && ["j", "k", "down", "up", "right", "l"].includes(name))
    return () => o.cycleGrid(["k", "up"].includes(name) ? -1 : 1)
  if (
    o.focusPane === "history" &&
    ["up", "k"].includes(name) &&
    focused instanceof SelectRenderable &&
    focused.getSelectedIndex() === 0
  )
    return o.focusLog
  return undefined
}
function workspaceAction(o: Options, key: KeyEvent, focused: Renderable | null): Action {
  if (key.name === "escape") return () => closeContext(o)
  if (isActionPaletteKey(key)) return o.openActions
  if (key.meta || key.option || key.super) return undefined
  if (key.ctrl)
    return (
      {
        m: o.toggleView,
        y: o.openConfiguration,
        o: o.actions.http,
        x: o.actions.export,
      } as Record<string, Action>
    )[key.name]
  if (key.shift)
    return (
      {
        m: o.toggleView,
        a: o.openActions,
        f: o.openFilter,
      } as Record<string, Action>
    )[key.name]
  if (["1", "2", "3", "4"].includes(key.name)) return () => o.switchProject(Number(key.name) - 1)
  if (key.name === "p" && o.projectUnavailable) return o.openPicker
  return (
    (
      {
        z: o.toggleZoom,
        m: o.chooseBox,
        s: o.toggleHistory,
        n: o.openPicker,
        x: o.closeProject,
        "/": o.focusManual,
      } as Record<string, Action>
    )[key.name] ??
    paneAction(o, key, focused) ??
    o.actions[key.name]
  )
}

/** Workspace keys never run while a text editor, PTY or modal owns input. */
export function useRunnerWorkspaceKeyboard(options: Options) {
  const renderer = useRenderer()
  const mapKey = useShortcutKeyHandler(options.shortcutContext)
  useKeyboard((physicalKey) => {
    const o = options
    if (!o.active || o.blocked || physicalKey.defaultPrevented) return
    const focused = renderer.currentFocusedRenderable
    if (focused instanceof EmbeddedTerminalRenderable) return
    const key = mapKey(physicalKey)
    if (focused instanceof InputRenderable || focused instanceof TextareaRenderable) {
      inputKey(o, key, focused)
      return
    }
    if (o.pickerMode !== "closed") {
      if (["escape", "q"].includes(key.name)) invoke(key, o.closePicker)
      else if (key.name === "/") invoke(key, () => o.projectSearchRef.current?.focus())
      return
    }
    invoke(key, workspaceAction(o, key, focused))
  })
}
