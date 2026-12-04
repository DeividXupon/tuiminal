import "./setup"
import { afterEach, expect, mock, test } from "bun:test"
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
import { HttpClient } from "../../packages/feature-http/src/HttpClient"
import { HttpSourcePicker } from "../../packages/feature-http/src/ui/HttpSourcePicker"
import { openLocalHttp } from "./http-source"

let tui: TestRendererSetup | undefined
afterEach(() => {
  act(() => tui?.renderer.destroy())
  tui = undefined
  setToolShortcuts("global", getDefaultShortcuts("global"))
  setToolShortcuts("http", getDefaultShortcuts("http"))
})
async function key(name: string, shift = false) {
  await act(async () => {
    tui!.mockInput.pressKey(name, { shift })
    if (name === "ESCAPE") await Bun.sleep(60)
  })
  await tui!.renderOnce()
}

async function settle(check: () => boolean) {
  for (let count = 0; count < 100; count++) {
    await act(async () => {
      await Bun.sleep(10)
      await tui!.renderOnce()
    })
    if (check()) return
  }
  throw new Error(tui!.captureCharFrame())
}

test("HTTP source chooser uses its actual configurable L/P actions and matching hints", async () => {
  setToolShortcuts("http", validateShortcuts("http", { "source-picker": { l: "F6", p: "F7" } }))
  const select = mock((_mode: "local" | "postman") => undefined)
  tui = await testRender(<HttpSourcePicker active onSelect={select} />, { width: 100, height: 30 })
  await tui.renderOnce()
  expect(tui.captureCharFrame()).toContain("[F6]")
  expect(tui.captureCharFrame()).toContain("[F7]")
  await key("l")
  await key("p")
  expect(select).not.toHaveBeenCalled()
  await key("F6")
  await key("F7")
  expect(select.mock.calls).toEqual([["local"], ["postman"]])
})

test("HTTP request remaps its method command without intercepting URL typing", async () => {
  setToolShortcuts(
    "http",
    validateShortcuts("http", {
      url: { "Shift+m": "F6" },
      request: { "Shift+m": "F6" },
      response: { "Shift+m": "F7" },
    }),
  )
  tui = await testRender(<HttpClient active />, { width: 120, height: 38 })
  await openLocalHttp(tui)
  const input = tui.renderer.root.findDescendantById("http-url-input") as InputRenderable
  expect(input).toBeDefined()
  const original = input.value
  await key("END")
  await key("m", true)
  expect(input.value).toBe(`${original}M`)
  await key("ESCAPE")
  await key("r")
  await tui.renderOnce()
  expect(tui.captureCharFrame()).toMatch(/GET\s+\[F6\]/)
  await key("m", true)
  expect(tui.captureCharFrame()).toMatch(/GET\s+\[F6\]/)
  await key("F6")
  expect(tui.captureCharFrame()).toMatch(/POST\s+\[F6\]/)
})

test("a scoped native response viewport remaps scroll keys after direct handlers", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { moveDown: "F6" } }))
  const direct = mock((name: string) => name)
  tui = await testRender(
    <ShortcutScope tool="http" context="response" rootId="response-scroll">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Native focused scrollbox exercises keyboard dispatch. */}
      <scrollbox
        id="response-scroll"
        focused
        height={6}
        scrollY
        onKeyDown={(event) => {
          direct(event.name)
        }}
      >
        {Array.from({ length: 30 }, (_, index) => `row ${index}`).map((row) => (
          <text key={row} content={row} height={1} />
        ))}
      </scrollbox>
    </ShortcutScope>,
    { width: 60, height: 10 },
  )
  await tui.renderOnce()
  const scroll = tui.renderer.root.findDescendantById("response-scroll") as ScrollBoxRenderable
  const start = scroll.scrollTop
  await key("ARROW_DOWN")
  expect(scroll.scrollTop).toBe(start)
  await key("F6")
  expect(direct).toHaveBeenLastCalledWith("down")
  expect(scroll.scrollTop).toBeGreaterThan(start)
})

test("multipart file selection and request navigation have independent actions and hints", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { nextTab: "F7" } }))
  setToolShortcuts(
    "http",
    validateShortcuts("http", {
      "request-multipart-table": { selectFilePart: "F6" },
    }),
  )
  tui = await testRender(<HttpClient active />, { width: 120, height: 48 })
  await openLocalHttp(tui)
  const click = async (id: string) => {
    const node = tui!.renderer.root.findDescendantById(id)!
    await act(async () => tui!.mockMouse.click(node.screenX + 1, node.screenY))
    await tui!.renderOnce()
  }
  await click("http-request-view-body")
  await click("http-body-kind-multipart")
  await click("http-key-value-enter-http-scratch-1-multipart")
  await settle(() => tui!.renderer.currentFocusedRenderable!.id.startsWith("http-key-value-name-"))
  await act(async () => tui!.mockInput.typeText("attachment"))
  await settle(
    () => (tui!.renderer.currentFocusedRenderable as InputRenderable)?.value === "attachment",
  )
  await key("ESCAPE")
  await settle(
    () =>
      tui!.renderer.currentFocusedRenderable?.id ===
      "http-key-value-section-http-scratch-1-multipart",
  )
  await key("ARROW_LEFT")
  expect(tui.captureCharFrame()).toContain("[F6]")
  expect(tui.captureCharFrame()).toContain("[F7→]")
  expect(tui.captureCharFrame()).toContain(" Text ")
  await key("F6")
  expect(tui.captureCharFrame()).toContain(" File ")
  await key("t")
  expect(tui.captureCharFrame()).toContain(" Text ")
  await key("F7")
  await settle(() => tui!.captureCharFrame().includes("SEM AUTENTICAÇÃO"))
  await click("http-request-view-body")
  expect(tui.captureCharFrame()).toContain(" Text ")
  expect(tui.captureCharFrame()).not.toContain(" File ")
})

test("HTTP opens and searches its action palette with global keys while preserving typing", async () => {
  setToolShortcuts(
    "global",
    validateShortcuts("global", { common: { focusSearch: "F6", openActions: "F11" } }),
  )
  setToolShortcuts("http", getDefaultShortcuts("http"))
  tui = await testRender(<HttpClient active />, { width: 120, height: 38 })
  await openLocalHttp(tui)
  const input = tui.renderer.root.findDescendantById("http-url-input") as InputRenderable
  const original = input.value
  await key("END")
  await act(async () => tui!.mockInput.typeText("/afzv?"))
  expect(input.value).toBe(`${original}/afzv?`)
  await key("F11")
  expect(tui.renderer.root.findDescendantById("http-action-palette")).toBeUndefined()
  await key("ESCAPE")
  await key("r")
  await key("?")
  expect(tui.renderer.root.findDescendantById("http-action-palette")).toBeUndefined()
  await key("F11")
  const search = () =>
    tui!.renderer.root.findDescendantById("http-action-palette-search") as
      | InputRenderable
      | undefined
  await settle(() => Boolean(search()))
  expect(tui.captureCharFrame()).toContain("[F6] Buscar")
  await key("/")
  expect(search()?.focused).toBe(false)
  await key("F6")
  await settle(() => Boolean(search()?.focused))
  await act(async () => tui!.mockInput.typeText("request/afzv?"))
  expect(search()?.value).toBe("request/afzv?")
  await key("F11")
  expect(search()?.focused).toBe(true)
  expect(search()?.value).toBe("request/afzv?")
  await key("ESCAPE")
  await settle(() => search()?.focused === false)
  await key("ESCAPE")
  await settle(() => !search())
  expect(input.value).toBe(`${original}/afzv?`)
})
