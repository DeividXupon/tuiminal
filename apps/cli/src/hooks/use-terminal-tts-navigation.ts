import {
  type BoxRenderable,
  CliRenderEvents,
  type InputRenderable,
  type KeyEvent,
  type Renderable,
  ScrollBoxRenderable,
} from "@opentui/core"
import { useKeyboard, useRenderer, useTerminalDimensions } from "@opentui/react"
import { useEffect, useRef, useState } from "react"

export type TtsControl = {
  id: string
  disabled?: boolean
  toggle?: boolean
  activate: () => void
}

type TtsInputId = "configuration-tts-text" | "configuration-tts-function"

function navigationDirection(key: KeyEvent, editing: boolean) {
  if (key.name === "tab") return key.shift ? -1 : 1
  if (editing) return null
  if (key.name === "up" || key.name === "k") return -1
  if (key.name === "down" || key.name === "j") return 1
  return null
}

function activatesControl(key: KeyEvent, control: TtsControl | undefined): control is TtsControl {
  if (!control || control.disabled) return false
  if (key.name === "enter" || key.name === "return") return true
  return (key.name === "space" || key.name === " ") && Boolean(control?.toggle)
}

function findTtsScroll(root: Renderable) {
  const scroll = root.findDescendantById("configuration-detail")
  return scroll instanceof ScrollBoxRenderable ? scroll : undefined
}

function pageDirection(name: string) {
  if (name === "pageup") return -1
  if (name === "pagedown") return 1
  return 0
}

function revealTtsControl(scroll: ScrollBoxRenderable, control: Renderable, feedback?: Renderable) {
  const viewportTop = scroll.viewport.screenY
  const height = scroll.viewport.height
  let top = control.screenY
  let bottom = top + control.height

  if (feedback?.height) {
    const bothTop = Math.min(top, feedback.screenY)
    const bothBottom = Math.max(bottom, feedback.screenY + feedback.height)
    if (bothBottom - bothTop <= height) {
      top = bothTop
      bottom = bothBottom
    }
  }

  const delta =
    top < viewportTop
      ? top - viewportTop
      : Math.min(top - viewportTop, Math.max(0, bottom - viewportTop - height))
  if (delta) scroll.scrollBy(delta)
}

export function useTerminalTtsNavigation({
  active,
  controls,
  status,
  onBack,
}: {
  active: boolean
  controls: TtsControl[]
  status: string
  onBack: () => void
}) {
  const renderer = useRenderer()
  const dimensions = useTerminalDimensions()
  const form = useRef<BoxRenderable | null>(null)
  const input = useRef<InputRenderable | null>(null)
  const functionInput = useRef<InputRenderable | null>(null)
  const [cursor, setCursor] = useState("configuration-tts-question")
  const cursorRef = useRef(cursor)
  const previousStatus = useRef(status)
  const select = (id: string) => {
    cursorRef.current = id
    setCursor(id)
    input.current?.blur()
    functionInput.current?.blur()
    form.current?.focus()
  }
  const edit = (id: TtsInputId) => {
    cursorRef.current = id
    setCursor(id)
    const target = id === "configuration-tts-text" ? input : functionInput
    target.current?.focus()
  }
  const enabled = controls.filter((control) => !control.disabled)
  const enabledIds = enabled.map((control) => control.id).join("|")
  useEffect(() => {
    if (active) {
      if (!input.current?.focused && !functionInput.current?.focused) form.current?.focus()
    } else {
      input.current?.blur()
      functionInput.current?.blur()
      form.current?.blur()
    }
  }, [active])
  // biome-ignore lint/correctness/useExhaustiveDependencies: resize and enabled controls change native geometry.
  useEffect(() => {
    if (!active) return
    const showFeedback = status && status !== previousStatus.current
    previousStatus.current = status
    const reveal = () => {
      const scroll = findTtsScroll(renderer.root)
      if (!scroll) return
      const control = scroll.findDescendantById(cursor)
      if (!control) return
      const feedback = showFeedback
        ? scroll.findDescendantById("configuration-tts-status")
        : undefined
      revealTtsControl(scroll, control, feedback)
    }
    reveal()
    renderer.once(CliRenderEvents.FRAME, reveal)
    return () => {
      renderer.off(CliRenderEvents.FRAME, reveal)
    }
  }, [active, cursor, dimensions.height, dimensions.width, enabledIds, renderer, status])

  const move = (direction: -1 | 1) => {
    const current = controls.findIndex((control) => control.id === cursorRef.current)
    for (let step = 1; step <= controls.length; step++) {
      const index = (current + direction * step + controls.length) % controls.length
      const next = controls[index]
      if (next && !next.disabled) {
        select(next.id)
        return
      }
    }
  }
  useKeyboard((key) => {
    if (!active || key.defaultPrevented) return
    const editing = input.current?.focused || functionInput.current?.focused
    const consume = () => {
      key.preventDefault()
      key.stopPropagation()
    }
    if (key.name === "escape") {
      consume()
      if (editing) select(cursorRef.current)
      else onBack()
      return
    }
    if (key.ctrl || key.meta || key.option || key.super) return
    const page = !editing && pageDirection(key.name)
    if (page) {
      consume()
      findTtsScroll(renderer.root)?.scrollBy(page, "viewport")
      return
    }
    const direction = navigationDirection(key, Boolean(editing))
    if (direction !== null) {
      consume()
      move(direction)
      return
    }
    if (editing) return
    const control = controls.find((item) => item.id === cursorRef.current)
    if (activatesControl(key, control)) {
      consume()
      control.activate()
    }
  })
  return { form, input, functionInput, cursor, select, edit }
}
