import { useRenderer } from "@opentui/react"
import type { Renderable } from "@opentui/core"
import { useKeyboard } from "@opentui/react"
import { useShortcutKeyHandler } from "@xupon/tuiminal-core/keyboard/react"
import { useEffect, useRef, useState } from "react"
import { FocusSelectionOverlay } from "@xupon/tuiminal-core/ui/FocusSelectionOverlay"
import { focusDirectionForKey, nextFocusTarget } from "@xupon/tuiminal-core/ui/focus-navigation"

const FOCUS_ID = "runner-box-selection"
type Target = { id: string; onFocus: () => void }
function isVisible(node: Renderable | undefined) {
  if (!node || node.width <= 0 || node.height <= 0) return false
  for (let current: Renderable | null = node; current; current = current.parent)
    if (!current.visible) return false
  return true
}

export function useRunnerBoxSelection({
  active,
  targets,
  current,
  shortcutContext,
}: {
  active: boolean
  targets: Target[]
  current: string
  shortcutContext?: string
}) {
  const renderer = useRenderer()
  const [selected, setSelected] = useState<string | null>(null)
  const origin = useRef(current)
  const rects = () =>
    targets.flatMap(({ id }) => {
      const node = renderer.root.findDescendantById(id)
      return node && isVisible(node)
        ? [
            {
              key: id,
              left: node.screenX,
              top: node.screenY,
              width: node.width,
              height: node.height,
            },
          ]
        : []
    })
  const focus = (id: string) => {
    setSelected(null)
    renderer.root.findDescendantById(FOCUS_ID)?.blur()
    targets.find((target) => target.id === id)?.onFocus()
  }
  const openSelection = () => {
    const visible = rects()
    let focused = renderer.currentFocusedRenderable
    while (focused && !visible.some((target) => target.key === focused?.id))
      focused = focused.parent
    const initial = visible.find((target) => target.key === (focused?.id ?? current)) ?? visible[0]
    if (!initial) return
    origin.current = initial.key
    setSelected(initial.key)
  }

  useEffect(() => {
    if (!active) setSelected(null)
  }, [active])
  useEffect(() => {
    if (selected) renderer.root.findDescendantById(FOCUS_ID)?.focus()
  }, [renderer, selected])
  useEffect(() => {
    if (selected) {
      const visible = rects()
      if (!visible.some((target) => target.key === selected)) setSelected(visible[0]?.key ?? null)
    }
  })

  const mapShortcutKey = useShortcutKeyHandler(shortcutContext)
  useKeyboard((physicalKey) => {
    const key = mapShortcutKey(physicalKey)
    if (!active || !selected || key.defaultPrevented) return
    key.preventDefault()
    key.stopPropagation()
    const plain = !key.ctrl && !key.meta && !key.option && !key.shift && !key.super
    const direction = plain ? focusDirectionForKey(key.name) : null
    if (direction) setSelected(nextFocusTarget(rects(), selected, direction))
    else if (plain && ["return", "enter", "linefeed"].includes(key.name)) focus(selected)
    else if (key.name === "escape" || (plain && key.name === "m")) focus(origin.current)
  })

  const open = active && selected !== null
  return {
    open,
    openSelection,
    overlay: (id: string) =>
      open ? (
        <FocusSelectionOverlay id={id} selected={selected === id} onFocus={() => focus(id)} />
      ) : null,
    focusNode: open ? (
      <box id={FOCUS_ID} focusable position="absolute" top={0} left={0} width={1} height={1} />
    ) : null,
  }
}
