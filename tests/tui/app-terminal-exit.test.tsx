import "./setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import { App } from "../../apps/cli/src/App"
import { getUiSettings, updateUiSettings } from "../../packages/core/src/settings/theme"
import * as terminal from "../../packages/feature-terminal/src/services/terminal"
import {
  hasActiveTermAgentsProcesses,
  registerTerminalResource,
} from "../../packages/feature-terminal/src/services/terminal-resources"
import { openLocalHttp } from "./http-source"

let tui: TestRendererSetup | undefined
const settings = getUiSettings()
const onlyTab = process.env.TUIMINAL_ONLY_TAB
const initialTab = process.env.TUIMINAL_INITIAL_TAB
const handles: terminal.TermAgentsProcessHandle[] = []
const startProcess = terminal.startTermAgentsProcess
let startSpy: ReturnType<typeof spyOn<typeof terminal, "startTermAgentsProcess">> | undefined
let output = ""

afterEach(async () => {
  await act(async () => {
    tui?.renderer.destroy()
    await Promise.all(handles.splice(0).map((handle) => handle.stop()))
  })
  tui = undefined
  startSpy?.mockRestore()
  updateUiSettings(settings)
  if (onlyTab === undefined) delete process.env.TUIMINAL_ONLY_TAB
  else process.env.TUIMINAL_ONLY_TAB = onlyTab
  if (initialTab === undefined) delete process.env.TUIMINAL_INITIAL_TAB
  else process.env.TUIMINAL_INITIAL_TAB = initialTab
})

async function settle(until: () => boolean) {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    await act(async () => Bun.sleep(10))
    if (!tui?.renderer.isDestroyed) await tui?.renderOnce()
    if (until()) return
  }
  throw new Error(`TUI did not settle: ${tui?.captureCharFrame()}`)
}

async function key(name: string, options: { ctrl?: boolean; meta?: boolean } = {}) {
  await act(async () => {
    if (name === "ENTER") tui?.mockInput.pressEnter()
    else tui?.mockInput.pressKey(name, options)
    if (name === "ESCAPE") await Bun.sleep(60)
  })
  if (!tui?.renderer.isDestroyed) await tui?.renderOnce()
}

async function click(id: string) {
  const target = tui?.renderer.root.findDescendantById(id)
  if (!target) throw new Error(`Missing control: ${id}`)
  await act(async () => tui?.mockMouse.click(target.screenX + 1, target.screenY))
  if (!tui?.renderer.isDestroyed) await tui?.renderOnce()
}

async function mount(isolated: boolean, width = 100) {
  if (isolated) process.env.TUIMINAL_ONLY_TAB = "terminal"
  else delete process.env.TUIMINAL_ONLY_TAB
  process.env.TUIMINAL_INITIAL_TAB = "terminal"
  updateUiSettings({ language: "pt-BR", terminalMasterKey: "Ctrl+B" })
  output = ""
  const decoder = new TextDecoder()
  startSpy = spyOn(terminal, "startTermAgentsProcess").mockImplementation((command, options) => {
    const handle = startProcess(command, {
      ...options,
      onData(data) {
        output += decoder.decode(data, { stream: true })
        options.onData(data)
      },
    })
    handles.push(handle)
    return handle
  })
  tui = await testRender(<App />, { width, height: 28, kittyKeyboard: true })
  await settle(() => Boolean(tui?.renderer.root.findDescendantById("terminal-sidebar-new")))
}

async function launchFixture() {
  await click("terminal-sidebar-new")
  await settle(() => tui?.renderer.currentFocusedRenderable?.id.startsWith("term-agents-") ?? false)
  const fixture = new URL("../fixtures/terminal-render-echo.ts", import.meta.url).pathname
  await act(async () => tui?.mockInput.typeText(`"${process.execPath}" "${fixture}"`))
  await key("ENTER")
  await settle(() => output.includes("STATUS=READY"))
  const pane = tui!.renderer.currentFocusedRenderable!
  const handle = handles[0]!
  const child = Number(output.match(/CHILD=(\d+);/)?.[1])
  expect(child).toBeGreaterThan(1)
  return { pane, handle, child }
}

async function requestExit() {
  await key("b", { ctrl: true })
  await key("q")
  await settle(() => tui?.renderer.currentFocusedRenderable?.id === "terminal-exit-modal")
}

test.each([false, true])(
  "Master Key Q confirms exit and preserves the native terminal when cancelled (isolated=%s)",
  async (isolated) => {
    await mount(isolated)
    const { pane, handle, child } = await launchFixture()
    const input = spyOn(handle, "write")
    for (const cancel of ["ESCAPE", "n", "interrupt", "mouse"]) {
      await requestExit()
      if (isolated) await act(async () => tui?.resize(45, 28))
      await tui?.renderOnce()
      expect(tui!.captureCharFrame()).toContain("SAIR COM TERMINAIS ATIVOS?")
      expect(tui!.captureCharFrame()).toContain("[Esc] Não")
      expect(tui!.captureCharFrame()).toContain("[Enter] Sim")
      expect(() => process.kill(handle.pid, 0)).not.toThrow()
      expect(() => process.kill(child, 0)).not.toThrow()
      await key("z")
      await key("3", { meta: true })
      expect(tui!.renderer.root.findDescendantById("terminal-exit-modal")).toBeDefined()
      if (cancel === "mouse") await click("application-exit-no")
      else if (cancel === "interrupt") await key("c", { ctrl: true })
      else await key(cancel)
      await settle(() => tui?.renderer.currentFocusedRenderable === pane)
      expect(tui!.renderer.root.findDescendantById("terminal-exit-modal")).toBeUndefined()
      expect(input).not.toHaveBeenCalled()
      expect(startSpy).toHaveBeenCalledTimes(1)
      if (isolated) await act(async () => tui?.resize(100, 28))
    }
    await act(async () => tui?.mockInput.typeText("still-here"))
    await settle(() => tui?.captureCharFrame().includes("INPUT=still-here") ?? false)
    await requestExit()
    if (isolated) await click("application-exit-yes")
    else await key("ENTER")
    await settle(() => tui?.renderer.isDestroyed ?? false)
    expect(() => process.kill(handle.pid, 0)).toThrow()
    expect(hasActiveTermAgentsProcesses()).toBe(false)
  },
  15_000,
)

test("an empty Terminal workspace exits without confirmation", async () => {
  await mount(true)
  expect(hasActiveTermAgentsProcesses()).toBe(false)
  await key("b", { ctrl: true })
  await key("q")
  await settle(() => tui?.renderer.isDestroyed ?? false)
})

test("exit combines HTTP changes with background terminals and guards repeated confirmation", async () => {
  await mount(false)
  const { handle } = await launchFixture()
  await key("b", { ctrl: true })
  await key("4", { meta: true })
  await settle(() => Boolean(tui?.renderer.root.findDescendantById("app-notification-dismiss-1")))
  for (const index of [1, 0]) {
    await settle(() => {
      const button = tui?.renderer.root.findDescendantById(`app-notification-dismiss-${index}`)
      return Boolean(button && button.screenX < 98)
    })
    await click(`app-notification-dismiss-${index}`)
    await settle(() => !tui?.renderer.root.findDescendantById(`app-notification-dismiss-${index}`))
  }
  await openLocalHttp(tui!)
  await settle(() => tui?.renderer.currentFocusedRenderable?.id === "http-url-input")
  await act(async () => tui?.mockInput.typeText("https://example.test/unsaved"))
  await key("ESCAPE")
  await key("q")
  await settle(() => tui?.renderer.currentFocusedRenderable?.id === "terminal-exit-modal")
  expect(tui!.captureCharFrame()).toContain("Há requests HTTP modificados.")
  expect(() => process.kill(handle.pid, 0)).not.toThrow()
  const pending = Promise.withResolvers<void>()
  let calls = 0
  const release = registerTerminalResource({
    stop: () => {
      calls += 1
      return pending.promise
    },
  })
  try {
    await key("ENTER")
    await settle(() => tui?.captureCharFrame().includes("Encerrando...") ?? false)
    await key("ENTER")
    await key("q")
    await key("ESCAPE")
    expect(calls).toBe(1)
    expect(tui!.renderer.root.findDescendantById("terminal-exit-modal")).toBeDefined()
    await act(async () => pending.resolve())
    await settle(() => tui?.renderer.isDestroyed ?? false)
  } finally {
    pending.resolve()
    release()
  }
}, 15_000)
