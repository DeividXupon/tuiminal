import "./setup"
import { afterEach, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act, useState } from "react"
import {
  ShortcutScope,
  useActiveKeyboard,
  useConfiguredKeyboard,
} from "../../packages/core/src/keyboard/react"

let tui: TestRendererSetup | undefined
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
})

test("input subscriptions follow activation and release options without stale callbacks", async () => {
  const received: string[] = []
  let update: (state: { active: boolean; release: boolean; label: string }) => void = () => {}
  function Harness() {
    const [state, setState] = useState({ active: true, release: true, label: "first" })
    update = setState
    useActiveKeyboard((key) => received.push(`${state.label}:${key.eventType}`), state.active, {
      release: state.release,
    })
    return <box />
  }
  tui = await testRender(<Harness />, { width: 40, height: 10, kittyKeyboard: true })
  const input = tui.renderer.keyInput
  const pressListeners = input.listenerCount("keypress")
  const releaseListeners = input.listenerCount("keyrelease")
  const send = () => act(() => tui?.mockInput.pressKey("\x1b[120;1u\x1b[120;1:3u"))
  send()
  expect(received).toEqual(["first:press", "first:release"])
  await act(async () => update({ active: true, release: true, label: "updated" }))
  send()
  expect(received.slice(-2)).toEqual(["updated:press", "updated:release"])
  for (let cycle = 0; cycle < 3; cycle++) {
    await act(async () => update({ active: false, release: true, label: "inactive" }))
    expect(input.listenerCount("keypress")).toBe(pressListeners - 1)
    expect(input.listenerCount("keyrelease")).toBe(releaseListeners - 1)
    received.length = 0
    send()
    expect(received).toEqual([])
    await act(async () => update({ active: true, release: false, label: "resumed" }))
    expect(input.listenerCount("keypress")).toBe(pressListeners)
    expect(input.listenerCount("keyrelease")).toBe(releaseListeners - 1)
    send()
    expect(received).toEqual(["resumed:press"])
  }
})

test("an inactive parent scope suspends nested configured handlers and restores them once", async () => {
  const received: string[] = []
  let activate: (active: boolean) => void = () => {}
  let mount: (mounted: boolean) => void = () => {}
  function Keyboard() {
    useConfiguredKeyboard((key) => received.push(key.name))
    return <box />
  }
  function Harness() {
    const [active, setActive] = useState(false)
    const [mounted, setMounted] = useState(true)
    activate = setActive
    mount = setMounted
    return mounted ? (
      <ShortcutScope tool="git" context="workspace" active={active}>
        <ShortcutScope context="diffs">
          <Keyboard />
        </ShortcutScope>
      </ShortcutScope>
    ) : null
  }
  tui = await testRender(<Harness />, { width: 40, height: 10 })
  const input = tui.renderer.keyInput
  const baseline = input.listenerCount("keypress")
  for (let cycle = 0; cycle < 3; cycle++) {
    act(() => tui?.mockInput.pressKey("x"))
    expect(received).toEqual([])
    await act(async () => activate(true))
    expect(input.listenerCount("keypress")).toBe(baseline + 1)
    act(() => tui?.mockInput.pressKey("x"))
    expect(received).toEqual(["x"])
    received.length = 0
    await act(async () => activate(false))
    expect(input.listenerCount("keypress")).toBe(baseline)
  }
  await act(async () => activate(true))
  await act(async () => mount(false))
  expect(input.listenerCount("keypress")).toBe(baseline)
})
