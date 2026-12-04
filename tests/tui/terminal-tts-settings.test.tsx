import "./setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import { type InputRenderable, ScrollBoxRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import { App } from "../../apps/cli/src/App"
import * as components from "../../apps/cli/src/features/components"
import { getUiSettings, updateUiSettings } from "../../packages/core/src/settings/theme"

let tui: TestRendererSetup | undefined
let discovery: ReturnType<typeof spyOn<typeof components, "discoverTerminalTtsEngines">> | undefined
let preview: ReturnType<typeof spyOn<typeof components, "previewTerminalTts">> | undefined
const settings = getUiSettings()
const onlyTab = process.env.TUIMINAL_ONLY_TAB

afterEach(() => {
  act(() => tui?.renderer.destroy())
  tui = undefined
  discovery?.mockRestore()
  preview?.mockRestore()
  updateUiSettings(settings)
  if (onlyTab === undefined) delete process.env.TUIMINAL_ONLY_TAB
  else process.env.TUIMINAL_ONLY_TAB = onlyTab
})

async function settle(until: () => boolean) {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui!.renderOnce()
    if (until()) return
  }
  throw new Error(`TUI did not settle: ${tui?.captureCharFrame()}`)
}

async function key(name: string, shift = false) {
  await act(async () => {
    if (name === "ENTER") tui!.mockInput.pressEnter()
    else if (name === "up" || name === "down") tui!.mockInput.pressArrow(name)
    else if (name === "tab") tui!.mockInput.pressTab({ shift })
    else if (name === "space") tui!.mockInput.pressKey(" ")
    else tui!.mockInput.pressKey(name, { shift })
    if (name === "ESCAPE") await Bun.sleep(70)
  })
  await tui!.renderOnce()
}

async function click(id: string) {
  const target = tui!.renderer.root.findDescendantById(id)
  expect(target).toBeDefined()
  await act(async () => {
    let parent = target?.parent
    while (parent) {
      if (parent instanceof ScrollBoxRenderable) parent.scrollChildIntoView(id)
      parent = parent.parent
    }
  })
  await tui!.renderOnce()
  await act(async () => tui!.mockMouse.click(target!.screenX + 1, target!.screenY))
  await tui!.renderOnce()
}

function input() {
  return tui!.renderer.root.findDescendantById(
    "configuration-terminal-tts-input",
  ) as InputRenderable
}

async function mount(width = 120, available = true, height = 32, customAvailable = false) {
  process.env.TUIMINAL_ONLY_TAB = "terminal"
  updateUiSettings({
    language: "en",
    terminalTts: { engine: null, question: false, completed: false },
  })
  discovery = spyOn(components, "discoverTerminalTtsEngines").mockResolvedValue([
    { id: "espeak-ng", available },
    { id: "say", available },
    { id: "sapi5", available: false },
    { id: "custom", available: customAvailable },
  ])
  preview = spyOn(components, "previewTerminalTts").mockResolvedValue("played")
  tui = await testRender(<App />, { width, height })
  await settle(() => Boolean(tui!.renderer.root.findDescendantById("terminal-sidebar-new")))
  await click("tutorial-settings-button")
  await key("j")
  await key("j")
  await settle(
    () => tui!.captureCharFrame().includes("VOICE (TTS)") && discovery!.mock.calls.length > 0,
  )
  await key("ENTER")
}

test("custom Bash function is saved, passed to preview, stopped and cleared", async () => {
  await mount(120, true, 32, true)
  await click("configuration-tts-engine-custom")
  expect(getUiSettings().terminalTts.engine).toBe("custom")
  await key("down")
  await key("ENTER")
  const name = tui!.renderer.root.findDescendantById(
    "configuration-tts-function-input",
  ) as InputRenderable
  expect(name.focused).toBe(true)
  await act(async () => tui!.mockInput.typeText("ex"))
  await key("ENTER")
  expect(getUiSettings().terminalTts.bashFunction).toBe("ex")
  expect(name.focused).toBe(false)

  preview!.mockImplementation(
    async (_target, _text, signal) =>
      new Promise((resolve) =>
        signal?.addEventListener("abort", () => resolve("cancelled"), { once: true }),
      ),
  )
  await click("configuration-terminal-tts-input")
  await act(async () => tui!.mockInput.typeText("Olá mundo"))
  await key("ENTER")
  expect(preview!.mock.calls.at(-1)?.slice(0, 2)).toEqual([{ bashFunction: "ex" }, "Olá mundo"])
  await click("configuration-tts-stop")
  expect(preview!.mock.calls.at(-1)?.[2]?.aborted).toBe(true)
  expect(input().value).toBe("Olá mundo")

  await click("configuration-tts-function-input")
  await act(async () => {
    tui?.mockInput.pressKey("END")
    tui?.mockInput.pressBackspace()
    tui?.mockInput.pressBackspace()
  })
  await key("ENTER")
  expect(getUiSettings().terminalTts.bashFunction).toBeUndefined()
  await click("configuration-terminal-tts-input")
  await key("ENTER")
  expect(preview!.mock.calls).toHaveLength(1)
})

test("TTS settings save both events independently and test literal input within the application", async () => {
  await mount()
  await key("1")
  expect(getUiSettings().terminalTts.question).toBe(false)
  await key("ENTER")
  expect(getUiSettings().terminalTts).toEqual({ engine: null, question: true, completed: false })
  await key("down")
  await key("ENTER")
  await key("up")
  await key("space")
  expect(getUiSettings().terminalTts.question).toBe(false)
  expect(getUiSettings().terminalTts.completed).toBe(true)
  await key("down")
  await key("down")
  await key("ENTER")
  expect(getUiSettings().terminalTts.engine).toBe("espeak-ng")
  await key("down")
  await key("ENTER")
  expect(getUiSettings().terminalTts.engine).toBe("say")
  await key("up")
  await key("ENTER")
  expect(getUiSettings().terminalTts.engine).toBe("espeak-ng")
  await key("p")
  expect(preview).not.toHaveBeenCalled()
  await key("tab")
  await key("tab")
  await key("tab")
  expect(input().focused).toBe(false)
  await key("ENTER")
  expect(input().focused).toBe(true)
  const originalInput = input()
  await act(async () => tui!.mockInput.typeText("qrjklhipsu12, teste"))
  await tui!.renderOnce()
  expect(input().value).toBe("qrjklhipsu12, teste")
  expect(getUiSettings().terminalTts).toEqual({
    engine: "espeak-ng",
    question: false,
    completed: true,
  })
  await key("ENTER")
  expect(preview!.mock.calls.at(-1)?.slice(0, 2)).toEqual(["espeak-ng", "qrjklhipsu12, teste"])
  expect(tui!.captureCharFrame()).toContain("Voice test completed.")
  await act(async () => tui!.resize(60, 28))
  await tui!.renderOnce()
  expect(input()).toBe(originalInput)
  expect(input().value).toBe("qrjklhipsu12, teste")
  await key("ESCAPE")
  expect(input().focused).toBe(false)
  expect(tui!.renderer.root.findDescendantById("configuration-modal")).toBeDefined()
  await key("ESCAPE")
  expect(tui!.renderer.root.findDescendantById("configuration-modal")).toBeDefined()
  expect(tui!.captureCharFrame()).toContain("[Enter/L]")
  await key("ESCAPE")
  expect(tui!.renderer.root.findDescendantById("configuration-modal")).toBeUndefined()
  await click("tutorial-settings-button")
  await key("j")
  await key("j")
  expect(getUiSettings().terminalTts).toEqual({
    engine: "espeak-ng",
    question: false,
    completed: true,
  })
}, 15_000)

test("compact mouse controls retain text on failure, retry, and cancel playback on category exit", async () => {
  await mount(60)
  await click("configuration-tts-completed")
  await click("configuration-tts-engine-say")
  await click("configuration-terminal-tts-input")
  await act(async () => tui!.mockInput.typeText("Test voice"))
  await key("ESCAPE")
  preview!.mockResolvedValueOnce("failed")
  await click("configuration-tts-preview")
  expect(tui!.captureCharFrame()).toContain("Could not play speech.")
  expect(input().value).toBe("Test voice")
  await click("configuration-tts-preview")
  expect(tui!.captureCharFrame()).toContain("Voice test completed.")
  let signal: AbortSignal | undefined
  preview!.mockImplementation((_engine, _text, value) => {
    signal = value
    return new Promise((resolve) =>
      value!.addEventListener("abort", () => resolve("cancelled"), { once: true }),
    )
  })
  await click("configuration-tts-preview")
  expect(signal?.aborted).toBe(false)
  await key("tab")
  await key("ENTER")
  expect(signal?.aborted).toBe(true)
  await click("configuration-tts-preview")
  expect(signal?.aborted).toBe(false)
  await key("ESCAPE")
  expect(signal?.aborted).toBe(true)
  await key("up")
  expect(tui!.renderer.root.findDescendantById("configuration-tts-form")).toBeUndefined()
  expect(getUiSettings().terminalTts.engine).toBe("say")
}, 15_000)

test("missing engines disable test and refresh discovers new installations without losing preferences", async () => {
  await mount(60, false)
  expect(tui!.captureCharFrame()).toContain("No compatible speech engine")
  await click("configuration-tts-engine-say")
  expect(getUiSettings().terminalTts.engine).toBeNull()
  await click("configuration-tts-question")
  await key("p")
  expect(preview).not.toHaveBeenCalled()
  discovery!.mockResolvedValue([{ id: "espeak-ng", available: true }])
  await click("configuration-tts-refresh")
  await click("configuration-tts-engine-espeak-ng")
  expect(getUiSettings().terminalTts).toEqual({
    engine: "espeak-ng",
    question: true,
    completed: false,
  })
  discovery!.mockRejectedValueOnce(new Error("probe failed"))
  await click("configuration-tts-refresh")
  expect(tui!.captureCharFrame()).toContain("Could not detect speech engines.")
  expect(getUiSettings().terminalTts.engine).toBe("espeak-ng")
  await click("configuration-tts-refresh")
  expect(tui!.captureCharFrame()).not.toContain("Could not detect speech engines.")
}, 15_000)

test("short TTS forms scroll with selection, skip disabled actions, and let Tab leave editing", async () => {
  await mount(60, true, 18)
  await key("down")
  await key("down")
  await key("ENTER")
  expect(getUiSettings().terminalTts.engine).toBe("espeak-ng")
  await key("down")
  await key("down")
  const before = discovery!.mock.calls.length
  await key("ENTER")
  await settle(() => discovery!.mock.calls.length > before)
  expect(getUiSettings().terminalTts.engine).toBe("espeak-ng")
  await key("tab")
  await key("ENTER")
  const scroll = tui!.renderer.root.findDescendantById(
    "configuration-detail",
  ) as ScrollBoxRenderable
  expect(scroll.scrollTop).toBeGreaterThan(0)
  expect(input().screenY).toBeGreaterThanOrEqual(scroll.viewport.screenY)
  expect(input().screenY).toBeLessThan(scroll.viewport.screenY + scroll.viewport.height)
  await act(async () => tui!.mockInput.typeText("j k 1 2 p s u"))
  await key("tab")
  expect(input().focused).toBe(false)
  await key("ENTER")
  expect(preview!.mock.calls.at(-1)?.slice(0, 2)).toEqual(["espeak-ng", "j k 1 2 p s u"])
  await key("tab", true)
  await key("ENTER")
  expect(input().focused).toBe(true)
  expect(input().value).toBe("j k 1 2 p s u")
  await key("ESCAPE")
  await key("up")
  await key("up")
  expect(tui!.captureCharFrame()).toContain("macOS say")
  expect(tui!.renderer.root.findDescendantById("configuration-tts-form")).toBeDefined()
  await key("ESCAPE")
  await click("configuration-terminal-tts-input")
  expect(input().focused).toBe(true)
  await act(async () => {
    tui!.mockInput.pressKey("e", { ctrl: true })
    tui!.mockInput.typeText(" more")
  })
  expect(input().value).toBe("j k 1 2 p s u more")
}, 15_000)

test.each([120, 60])("custom TTS scrolls inside the modal at width %i", async (width) => {
  await mount(width, true, 16, true)
  await click("configuration-tts-engine-custom")
  const root = tui?.renderer.root
  const modal = root?.findDescendantById("configuration-modal")
  const scroll = root?.findDescendantById("configuration-detail")
  if (!(scroll instanceof ScrollBoxRenderable) || !modal) throw new Error("Missing TTS viewport")

  scroll.scrollTo(0)
  await tui?.renderOnce()
  expect(scroll.scrollHeight).toBeGreaterThan(scroll.viewport.height)
  expect(scroll.viewport.screenY + scroll.viewport.height).toBeLessThan(
    modal.screenY + modal.height - 1,
  )
  expect(scroll.verticalScrollBar.visible).toBe(true)
  expect(tui?.captureCharFrame()).toContain("[PgUp/PgDn]")
  await key("\x1b[6~")
  expect(scroll.scrollTop).toBeGreaterThan(0)
  await key("\x1b[5~")
  expect(scroll.scrollTop).toBe(0)
  const { screenX, screenY } = scroll.viewport
  await act(async () => {
    for (let step = 0; step < scroll.scrollHeight; step++) {
      await tui?.mockMouse.scroll(screenX + 2, screenY + 1, "down")
    }
  })
  await tui?.renderOnce()
  expect(scroll.scrollTop).toBeGreaterThan(0)
  expect(input().screenY).toBeGreaterThanOrEqual(scroll.viewport.screenY)
  expect(input().screenY).toBeLessThan(scroll.viewport.screenY + scroll.viewport.height)
})

test("automatic TTS scrolling keeps the current control visible when playback reports a result", async () => {
  await mount(46, true, 14, true)
  const root = tui?.renderer.root
  const scroll = root?.findDescendantById("configuration-detail")
  if (!(scroll instanceof ScrollBoxRenderable)) throw new Error("Missing TTS viewport")
  const visible = (id: string) => {
    const control = root?.findDescendantById(`configuration-tts-${id}`)
    if (!control) throw new Error(`Missing TTS control ${id}`)
    expect(control.screenY).toBeGreaterThanOrEqual(scroll.viewport.screenY)
    expect(control.screenY + control.height).toBeLessThanOrEqual(
      scroll.viewport.screenY + scroll.viewport.height,
    )
  }
  for (const id of ["completed", "engine-espeak-ng", "engine-say", "engine-custom"]) {
    await key("down")
    visible(id)
  }
  await key("ENTER")
  await key("tab")
  visible("function")
  await key("ENTER")
  await act(async () => tui?.mockInput.typeText("ex"))
  await key("ENTER")
  await key("tab")
  visible("refresh")
  await key("tab")
  visible("text")
  await key("ENTER")
  await act(async () => tui?.mockInput.typeText("Olá"))
  await key("tab")
  visible("preview")

  const playback = Promise.withResolvers<"played">()
  preview?.mockReturnValue(playback.promise)
  await key("ENTER")
  await key("tab")
  visible("stop")
  await key("tab")
  visible("question")
  await act(async () => playback.resolve("played"))
  await tui?.renderOnce()
  visible("question")
  await key("tab", true)
  visible("preview")
})
