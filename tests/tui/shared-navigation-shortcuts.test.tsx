import "./setup"
import { afterEach, expect, test } from "bun:test"
import type { ScrollBoxRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act, useEffect, useRef } from "react"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { ShortcutScope } from "../../packages/core/src/keyboard/react"
import { HttpSourcePicker } from "../../packages/feature-http/src/ui/HttpSourcePicker"
import { TerminalLocationDialog } from "../../packages/feature-terminal/src/ui/TerminalLocationDialog"

let tui: TestRendererSetup | undefined
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  for (const tool of ["global", "http", "terminal", "runner"] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})
async function settle(check: () => boolean) {
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    if (check()) return
  }
  throw new Error(`Navigation did not settle:\n${tui?.captureCharFrame()}`)
}
async function key(name: string, ctrl = false) {
  await act(async () => tui?.mockInput.pressKey(name, { ctrl }))
  await tui?.renderOnce()
}

function configure(common: Record<string, string[]>) {
  setToolShortcuts("global", validateShortcuts("global", { common }))
}

test("HTTP source picker uses all four Vim directions and keeps Local on Ctrl+L", async () => {
  configure({})
  const selected: string[] = []
  tui = await testRender(<HttpSourcePicker active onSelect={(source) => selected.push(source)} />, {
    width: 100,
    height: 30,
  })
  await settle(() => tui?.renderer.currentFocusedRenderable?.id === "http-source-local-card")
  expect(tui.captureCharFrame()).toContain("[Ctrl+L] Abrir local")
  for (const motion of ["h", "j", "k", "l"]) {
    await key(motion)
    await settle(() => tui?.renderer.currentFocusedRenderable?.id === "http-source-postman-card")
    expect(selected).toEqual([])
    await key(motion)
    await settle(() => tui?.renderer.currentFocusedRenderable?.id === "http-source-local-card")
  }
  await key("l", true)
  expect(selected).toEqual(["local"])
})

test("Terminal location picker accepts every arrow/Vim pair and global remapping", async () => {
  configure({})
  let remote = 0
  tui = await testRender(
    <TerminalLocationDialog
      profile={{ id: "fixture", name: "Fixture", host: "fixture.test" }}
      onLocal={() => {}}
      onRemote={() => {
        remote++
      }}
      onClose={() => {}}
    />,
    { width: 100, height: 30 },
  )
  await settle(() => tui?.renderer.currentFocusedRenderable?.id === "terminal-location-dialog")
  for (const motion of [
    "ARROW_LEFT",
    "h",
    "ARROW_DOWN",
    "j",
    "ARROW_UP",
    "k",
    "ARROW_RIGHT",
    "l",
  ]) {
    await key(motion)
    await key("RETURN")
    await key(motion)
  }
  expect(remote).toBe(8)
  configure({ moveLeft: ["F6"], moveRight: ["F7"], moveUp: ["F8"], moveDown: ["F9"] })
  await key("l")
  await key("RETURN")
  expect(remote).toBe(8)
  await key("F7")
  await key("RETURN")
  expect(remote).toBe(9)
})

function NativeScroller() {
  const scroll = useRef<ScrollBoxRenderable | null>(null)
  useEffect(() => scroll.current?.focus(), [])
  return (
    <scrollbox id="shared-page-scroll" ref={scroll} scrollY height={8}>
      <text content={Array.from({ length: 80 }, (_, index) => `row ${index}`).join("\n")} />
    </scrollbox>
  )
}

test("configured page keys reach native scrolling and suppress removed page keys", async () => {
  configure({ previousPage: ["F6"], nextPage: ["F7"] })
  tui = await testRender(
    <ShortcutScope tool="runner" context="workspace" rootId="shared-page-scroll">
      <NativeScroller />
    </ShortcutScope>,
    { width: 80, height: 12 },
  )
  await settle(() => tui?.renderer.currentFocusedRenderable?.id === "shared-page-scroll")
  const scroll = tui.renderer.currentFocusedRenderable as ScrollBoxRenderable
  await key("F7")
  await settle(() => scroll.scrollTop > 0)
  const position = scroll.scrollTop
  await key("\u001b[6~")
  expect(scroll.scrollTop).toBe(position)
  await key("F6")
  expect(scroll.scrollTop).toBeLessThan(position)
})
