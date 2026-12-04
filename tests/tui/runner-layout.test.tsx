import "./setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import type { InputRenderable, ScrollBoxRenderable, SelectRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import { Runner } from "../../packages/feature-runner/src/RunnerWorkspace"
import * as service from "../../packages/feature-runner/src/services/runner"
import * as storage from "../../packages/feature-runner/src/storage/runner-config"
import type { RunnerProcessCallbacks } from "../../packages/feature-runner/src/model/types"
import { getUiSettings, updateUiSettings } from "../../packages/core/src/settings/theme"

let tui: TestRendererSetup
const restore: (() => void)[] = []
const settings = getUiSettings()
const focus = () => tui.renderer.currentFocusedRenderable?.id
const find = (id: string) => tui.renderer.root.findDescendantById(id)
const frame = () => tui.captureCharFrame()
async function settle(predicate: () => boolean) {
  for (let n = 0; n < 100; n++) {
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    if (predicate()) return
  }
  throw new Error(`Not settled: ${focus()}\n${frame()}`)
}
async function key(name: string, shift = false, ctrl = false) {
  await act(async () => tui.mockInput.pressKey(name, { shift, ctrl }))
  await act(async () => Bun.sleep(name === "ESCAPE" ? 65 : 10))
  await tui.renderOnce()
}
async function click(id: string, row = 0) {
  const target = find(id)!
  expect(target).toBeDefined()
  await act(async () => tui.mockMouse.click(target.screenX + 2, target.screenY + row))
  await tui.renderOnce()
}
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  for (const cleanup of restore.splice(0)) cleanup()
  updateUiSettings(settings)
})
async function mount(width = 140, height = 36, projects: string[] = []) {
  updateUiSettings({ language: "en", layout: "framed" })
  const startup = spyOn(storage, "loadRunnerStartupState").mockReturnValue({
    session: {
      openedProjects: projects,
      activeProject: projects[0] ?? null,
      viewMode: "single",
      environmentProfiles: {},
    },
    history: [],
  })
  const session = spyOn(storage, "saveRunnerSession").mockImplementation(() => {})
  const history = spyOn(storage, "saveRunnerHistoryEntry").mockImplementation(() => {})
  restore.push(
    () => startup.mockRestore(),
    () => session.mockRestore(),
    () => history.mockRestore(),
  )
  const commands = Array.from({ length: 8 }, (_, index) => ({
    ...service.createShellRunnerCommand(`printf 'output-${index}'`),
    id: `layout-${index}`,
    label: `service-${index}`,
  }))
  const context = spyOn(service, "resolveRunnerProjectContext").mockImplementation(
    async (root) => ({
      root: root!,
      commands,
      environmentProfiles: [],
      flows: [
        {
          id: "dev",
          label: "Development",
          autostart: false,
          stages: [{ commandIds: ["layout-0", "layout-1"], waitFor: "started" as const }],
        },
      ],
    }),
  )
  const launches: RunnerProcessCallbacks[] = []
  const ports = spyOn(service, "discoverRunnerListeningPorts").mockResolvedValue([])
  let stops = 0
  const writes: string[] = []
  const start = spyOn(service, "startRunnerProcess").mockImplementation(
    (_root, _command, callbacks) => {
      launches.push(callbacks)
      callbacks.onLine(`output-${launches.length}`, "stdout")
      return {
        pid: 900000 + launches.length,
        interactive: true,
        write: (value) => {
          writes.push(String(value))
        },
        stop: async () => {
          stops++
          callbacks.onExit({ code: null, signal: "SIGTERM", stopped: true })
        },
      }
    },
  )
  restore.push(
    () => context.mockRestore(),
    () => start.mockRestore(),
    () => ports.mockRestore(),
  )
  tui = await testRender(<Runner active />, { width, height, kittyKeyboard: true })
  await settle(() => focus() === "runner-command-list")
  return { launches, start, stops: () => stops, writes }
}

test.each([
  [140, 36],
  [100, 30],
  [60, 24],
])("selection, contextual keys and modal focus at %ix%i", async (width, height) => {
  const io = await mount(width, height)
  await click("runner-command-list", 2)
  expect(io.start).not.toHaveBeenCalled()
  expect((find("runner-command-list") as SelectRenderable).getSelectedIndex()).toBe(1)
  await key("l")
  await settle(() => focus() === "runner-log-scroll")
  expect(frame()).toContain("service-1")
  expect(frame()).toContain("printf")
  await key(" ")
  expect(io.start).not.toHaveBeenCalled()
  await key("h")
  await key("RETURN")
  await settle(() => io.launches.length === 1)
  expect(focus()).toBe("runner-command-list")
  await key("l")
  await settle(() => frame().includes("output-1"))
  const log = find("runner-log-scroll")
  await key("f")
  await settle(() => focus() === "runner-log-filter")
  await act(async () => tui.mockInput.typeText("mzs?af"))
  expect(focus()).toBe("runner-log-filter")
  expect(find("runner-action-palette")).toBeUndefined()
  expect(io.stops()).toBe(0)
  await key("ESCAPE")
  await settle(() => focus() === "runner-log-scroll")
  expect(find("runner-log-scroll")).toBe(log)
  await key("?")
  await settle(() => focus() === "runner-action-palette")
  await key("ESCAPE")
  await settle(() => focus() === "runner-log-scroll")
  await key("i")
  await settle(() => focus() === "runner-process-input")
  await act(async () => tui.mockInput.typeText("mzs?af"))
  expect((find("runner-process-input") as InputRenderable).value).toBe("mzs?af")
  await key("RETURN")
  expect(io.writes).toEqual(["mzs?af\n"])
  await key("ESCAPE")
  await key("h")
  await key("f")
  await settle(() => focus() === "runner-process-list")
  expect(frame()).toContain("Active")
  await key("f")
  await settle(() => focus() === "runner-flow-list")
  expect(frame()).toContain("Development")
  await click("runner-flow-list")
  expect(io.launches).toHaveLength(1)
  for (const id of [
    "runner-footer-open",
    "runner-footer-log",
    "runner-footer-multi",
    "runner-footer-zoom",
    "runner-action-palette-open",
  ]) {
    const node = find(id)!
    expect(node.screenY + node.height).toBeLessThanOrEqual(height!)
    expect(node.screenX + node.width).toBeLessThanOrEqual(width!)
  }
})

test("multi grid retains native views, scrolls, zooms, resizes and keeps failed logs", async () => {
  const io = await mount()
  for (let i = 0; i < 8; i++) {
    await key("RETURN")
    await settle(() => io.launches.length === i + 1)
    if (i < 7) await key("j")
  }
  const log = find("runner-log-scroll")
  const input = find("runner-process-input")
  await key("m", true)
  await key("l")
  await settle(() => focus() === "runner-multi-grid")
  const grid = find("runner-multi-grid") as ScrollBoxRenderable
  const cards = grid.getChildren()[0]?.getChildren()
  expect(cards).toBeDefined()
  expect(grid.scrollHeight).toBeGreaterThan(grid.viewport.height)
  const lastCard = () => grid.content.getChildren().at(-1)!
  expect(lastCard().screenY).toBeGreaterThanOrEqual(grid.viewport.screenY)
  expect(lastCard().screenY + lastCard().height).toBeLessThanOrEqual(
    grid.viewport.screenY + grid.viewport.height,
  )
  await click(lastCard().id, 2)
  expect(io.stops()).toBe(0)
  await key("j")
  await key("z")
  await settle(() => focus() === "runner-log-scroll")
  expect(find("runner-log-scroll")).toBe(log)
  expect(find("runner-process-input")).toBe(input)
  expect(frame()).toContain("[Z] Restore")
  await key("ESCAPE")
  await settle(() => focus() === "runner-multi-grid")
  expect(find("runner-multi-grid")).toBe(grid)
  await act(async () => tui.resize(100, 30))
  await tui.renderOnce()
  expect(find("runner-multi-grid")).toBe(grid)
  expect(grid.scrollHeight).toBeGreaterThan(grid.viewport.height)
  await act(async () => tui.resize(60, 24))
  await tui.renderOnce()
  expect(focus()).toBe("runner-multi-grid")
  await key("h")
  await settle(() => focus() === "runner-command-list")
  await key("l")
  await settle(() => focus() === "runner-multi-grid")
  expect(io.stops()).toBe(0)
  act(() => io.launches[0]!.onExit({ code: 7, signal: null, stopped: false }))
  await key("h")
  await key("a")
  await key("f")
  for (let i = 0; i < 8; i++) {
    if ((find("runner-command-list") as SelectRenderable).getSelectedIndex() === 0) break
    await key("k")
  }
  await key("z")
  await settle(() => frame().includes("EXIT 7"))
  expect(frame()).toContain("Previous run")
  expect(frame()).toContain("output-1")
  expect(io.start).toHaveBeenCalledTimes(8)
})

test("Flows run through the real plan scheduler and stop their owned executions", async () => {
  const io = await mount()
  await key("f")
  await key("f")
  await settle(() => focus() === "runner-flow-list")
  await key("RETURN")
  await settle(() => io.launches.length === 2)
  expect(frame()).toContain("RUNNING")
  await key(" ")
  await settle(() => io.stops() === 2)
  expect(io.start).toHaveBeenCalledTimes(2)
})

test("project switches retain selections, drafts, log focus and running handles", async () => {
  const root = process.env.TUIMINAL_WORKDIR!
  const io = await mount(140, 36, [root, `${root}/second`])
  await key("j")
  await key("RETURN")
  await settle(() => io.launches.length === 1)
  await key("/")
  await act(async () => tui.mockInput.typeText("unfinished command"))
  await key("ESCAPE")
  await key("l")
  const log = find("runner-log-scroll")
  await key("i")
  await act(async () => tui.mockInput.typeText("unfinished input"))
  await key("ESCAPE")
  await key("2")
  await settle(() => focus() === "runner-command-list")
  expect((find("runner-command-list") as SelectRenderable).getSelectedIndex()).toBe(0)
  expect((find("runner-command-input") as InputRenderable).value).toBe("")
  await key("1")
  await settle(() => focus() === "runner-log-scroll")
  expect((find("runner-command-list") as SelectRenderable).getSelectedIndex()).toBe(1)
  expect((find("runner-command-input") as InputRenderable).value).toBe("unfinished command")
  expect((find("runner-process-input") as InputRenderable).value).toBe("unfinished input")
  expect(find("runner-log-scroll")).toBe(log)
  expect(frame()).toContain("output-1")
  expect(io.stops()).toBe(0)
  expect(io.start).toHaveBeenCalledTimes(1)
})
