import { useRenderer } from "@opentui/react"
import { remapShortcutForFocus, useActiveKeyboard } from "@xupon/tuiminal-core/keyboard/react"
import { focusedRenderableId, ownsKeyboardFocus } from "@xupon/tuiminal-core/keyboard/scope"
import { gitKeyboardScope } from "../keyboard"

export function useLocalConfigurationShortcut(
  active: boolean,
  onOpen?: (() => void) | undefined,
  context = "diffs",
) {
  const renderer = useRenderer()
  useActiveKeyboard((physical) => {
    const key = remapShortcutForFocus("git", context, physical, renderer.currentFocusedRenderable)
    if (
      !active ||
      !onOpen ||
      key.defaultPrevented ||
      !key.ctrl ||
      key.name !== "p" ||
      key.shift ||
      key.meta ||
      key.option ||
      key.super ||
      key.repeated ||
      key.eventType !== "press"
    )
      return
    const focusedId = focusedRenderableId(renderer.currentFocusedRenderable)
    if (
      ownsKeyboardFocus(gitKeyboardScope, focusedId) ||
      focusedId?.startsWith("git-partial-stage-")
    )
      return
    key.preventDefault()
    key.stopPropagation()
    onOpen()
  }, active && Boolean(onOpen))
}
