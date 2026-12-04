import "./setup"
import { afterEach, expect, test } from "bun:test"
import type { InputRenderable, ScrollBoxRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { ShortcutScope } from "../../packages/core/src/keyboard/react"
import { GitCommandConsole } from "../../packages/feature-git/src/ui/base/GitCommandConsole"
import { HttpClient } from "../../packages/feature-http/src/HttpClient"
import { openLocalHttp } from "./http-source"

let tui: TestRendererSetup | undefined
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  for (const tool of ["global", "git", "http"] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

async function key(name: string) {
  await act(async () => {
    tui!.mockInput.pressKey(name)
    if (name === "ESCAPE") await Bun.sleep(60)
  })
  await tui!.renderOnce()
}

async function settle(check: () => boolean) {
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => Bun.sleep(10))
    await tui!.renderOnce()
    if (check()) return
  }
  throw new Error(tui!.captureCharFrame())
}

test("HTTP global pane selection and maximize keys keep hints and modal ownership aligned", async () => {
  setToolShortcuts(
    "global",
    validateShortcuts("global", {
      common: { choosePane: "F6", toggleMaximize: "F8" },
    }),
  )
  tui = await testRender(<HttpClient active />, { width: 180, height: 40 })
  await openLocalHttp(tui)
  await key("ESCAPE")
  await key("r")
  await key("F6")
  await settle(() => tui!.renderer.currentFocusedRenderable?.id === "http-box-selection")
  await key("m")
  expect(tui.renderer.currentFocusedRenderable?.id).toBe("http-box-selection")
  await key("F6")
  await settle(() => tui!.renderer.currentFocusedRenderable?.id !== "http-box-selection")
  expect(tui.captureCharFrame()).toContain("[F8] Maximizar")
  await key("F8")
  await settle(() => tui!.captureCharFrame().includes("[F8] Restaurar"))
  await key("F10")
  expect(tui.captureCharFrame()).toContain("[F8] Restaurar")
  await key("F8")
  await settle(() => tui!.captureCharFrame().includes("[F8] Maximizar"))
})

test("Git console uses global maximize while its command input preserves literal text", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { toggleMaximize: "F8" } }))
  let toggles = 0
  tui = await testRender(
    <GitCommandConsole
      width={100}
      focused
      expanded={false}
      running={false}
      lines={[]}
      value=""
      autocomplete={{
        suggestions: [],
        selectedIndex: 0,
        open: false,
        syncCursor: () => {},
        navigate: () => false,
        apply: () => null,
        dismiss: () => false,
      }}
      onInput={() => {}}
      onSubmit={() => {}}
      onFocus={() => {}}
      onNavigate={() => {}}
      onToggleExpanded={() => {
        toggles++
      }}
    />,
    { width: 120, height: 20 },
  )
  await tui.renderOnce()
  const input = tui.renderer.root.findDescendantById("git-command-input") as InputRenderable
  expect(input).toBeDefined()
  await act(async () => {
    input.focus()
    await tui!.mockInput.typeText("hjklm")
  })
  expect(input.value).toBe("hjklm")
  expect(tui.captureCharFrame()).toContain("[F8] Maximizar")
  await key("F10")
  expect(toggles).toBe(0)
  await key("F8")
  expect(toggles).toBe(1)
})

test("global page keys reach the native response viewport and suppress old bindings", async () => {
  setToolShortcuts(
    "global",
    validateShortcuts("global", {
      common: { previousPage: "F9", nextPage: "F11" },
    }),
  )
  tui = await testRender(
    <ShortcutScope tool="http" context="response" rootId="common-page-scroll">
      <scrollbox id="common-page-scroll" focused height={6} scrollY>
        {Array.from({ length: 100 }, (_, index) => `row ${index}`).map((row) => (
          <text key={row} content={row} height={1} />
        ))}
      </scrollbox>
    </ShortcutScope>,
    { width: 60, height: 10 },
  )
  await tui.renderOnce()
  const scroll = tui.renderer.root.findDescendantById("common-page-scroll") as ScrollBoxRenderable
  expect(scroll.scrollTop).toBe(0)
  await key("\u001b[6~")
  expect(scroll.scrollTop).toBe(0)
  await key("F11")
  expect(scroll.scrollTop).toBeGreaterThan(0)
  await key("F9")
  expect(scroll.scrollTop).toBe(0)
})
