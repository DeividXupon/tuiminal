import "./setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import { InputRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { DatabaseConnectionModal } from "../../packages/feature-database/src/ui/DatabaseConnectionModal"
import { Runner } from "../../packages/feature-runner/src/RunnerWorkspace"
import * as runnerService from "../../packages/feature-runner/src/services/runner"

let tui: TestRendererSetup | undefined
const focus = () => tui?.renderer.currentFocusedRenderable?.id
const node = (id: string) => tui?.renderer.root.findDescendantById(id)

afterEach(() => {
  act(() => tui?.renderer.destroy())
  tui = undefined
  for (const tool of ["global", "database", "runner"] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

function configureShared() {
  setToolShortcuts(
    "global",
    validateShortcuts("global", {
      common: { previousTab: "F6", nextTab: "F7", focusSearch: "F8", openActions: "F9" },
    }),
  )
}

async function settle(until: () => boolean) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    if (until()) return
  }
  throw new Error(`Shared shortcut did not settle: ${focus()}\n${tui?.captureCharFrame()}`)
}

async function key(name: string, ctrl = false) {
  await act(async () => tui?.mockInput.pressKey(name, { ctrl }))
  await act(async () => Bun.sleep(name === "ESCAPE" ? 65 : 10))
  await tui?.renderOnce()
}

test("global tab keys select Database drivers and preserve form typing", async () => {
  configureShared()
  tui = await testRender(
    <DatabaseConnectionModal
      open
      connections={[]}
      selectedConnectionId={null}
      startInForm
      onClose={() => {}}
      onSelect={() => {}}
      onCreated={() => {}}
      onDeleted={() => {}}
    />,
    { width: 100, height: 30 },
  )
  await settle(() => focus() === "db-connection-name")
  const input = node("db-connection-name")
  if (!(input instanceof InputRenderable)) throw new Error("Missing connection name")
  await act(async () => tui?.mockInput.typeText("afzv/?"))
  expect(input.value).toContain("afzv/?")
  await key("F7")
  expect(tui.captureCharFrame()).toContain("◆ MySQL")
  await key("ESCAPE")
  await settle(() => !input.focused)
  expect(tui.captureCharFrame()).toContain("[F6←]/[F7→]")
  await key("f")
  expect(tui.captureCharFrame()).toContain("◆ MySQL")
  await key("F7")
  expect(tui.captureCharFrame()).toContain("◆ Postgres")
  await key("F6")
  expect(tui.captureCharFrame()).toContain("◆ MySQL")
  expect(input.value).toContain("afzv/?")
})

test("Runner project search uses the global search key while command input keeps its local key", async () => {
  configureShared()
  tui = await testRender(<Runner active />, { width: 140, height: 36, kittyKeyboard: true })
  await settle(() => focus() === "runner-command-list")
  await key("/")
  expect(focus()).toBe("runner-command-input")
  await key("ESCAPE")
  await key("n")
  await settle(() => Boolean(node("runner-project-list")))
  await act(async () => node("runner-project-list")?.focus())
  await key("/")
  expect(focus()).toBe("runner-project-list")
  await key("F8")
  expect(focus()).toBe("runner-project-search")
  await act(async () => tui?.mockInput.typeText("afzv/?"))
  expect(node("runner-project-search")).toHaveProperty("value", "afzv/?")
  await key("F9")
  expect(focus()).toBe("runner-project-search")
  expect(node("runner-action-palette")).toBeUndefined()
  await key("ESCAPE")
  await key("ESCAPE")
  await settle(() => focus() === "runner-command-list")
  await key("F9")
  await settle(() => focus() === "runner-action-palette")
  expect(tui.captureCharFrame()).toContain("[F8] Buscar")
})

test("Runner categories follow global tabs in both layouts while logs keep their filter", async () => {
  configureShared()
  const context = spyOn(runnerService, "resolveRunnerProjectContext").mockResolvedValue({
    root: process.env.TUIMINAL_WORKDIR!,
    flows: [],
    environmentProfiles: [],
    commands: ["first", "second", "third"].map((id) => ({
      id,
      label: id,
      category: "custom",
      description: "fixture",
      program: "fixture",
      args: [],
      displayCommand: id,
    })),
  })
  const spawn = spyOn(runnerService, "startRunnerProcess").mockImplementation(
    (_root, _command, callbacks) => ({
      pid: null,
      interactive: false,
      write: () => {},
      stop: async () => callbacks.onExit({ code: null, signal: "SIGTERM", stopped: true }),
    }),
  )
  try {
    tui = await testRender(<Runner active />, { width: 100, height: 36, kittyKeyboard: true })
    await settle(() => focus() === "runner-command-list")
    for (let index = 0; index < 3; index += 1) {
      await key("RETURN")
      await settle(() => spawn.mock.calls.length === index + 1)
      if (index < 2) await key("ARROW_DOWN")
    }
    await key("f")
    expect(focus()).toBe("runner-command-list")
    await key("F7")
    await settle(() => focus() === "runner-process-list")
    expect(tui.captureCharFrame()).toContain("[F7→]")
    await key("F6")
    await settle(() => focus() === "runner-command-list")
    await key("l")
    await key("f")
    await settle(() => focus() === "runner-log-filter")
    await key("ESCAPE")
    await key("h")
    await key("m", true)
    await settle(() => tui?.captureCharFrame().includes("[Shift+M] Único") ?? false)
    await key("f")
    expect(focus()).toBe("runner-command-list")
    await key("F7")
    await settle(() => focus() === "runner-process-list")
    expect(tui.captureCharFrame()).toContain("[F6←]")
    await key("F6")
    await settle(() => focus() === "runner-command-list")
    await key("l")
    await settle(() => focus() === "runner-multi-grid")
    await key("f")
    await settle(() => focus() === "runner-log-filter")
    expect(spawn).toHaveBeenCalledTimes(3)
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    spawn.mockRestore()
    context.mockRestore()
  }
})

test("Runner preserves its HTTP port action on Ctrl+O while H navigates panels", async () => {
  setToolShortcuts("global", getDefaultShortcuts("global"))
  const context = spyOn(runnerService, "resolveRunnerProjectContext").mockResolvedValue({
    root: process.env.TUIMINAL_WORKDIR!,
    flows: [],
    environmentProfiles: [],
    commands: [
      {
        id: "fixture",
        label: "Fixture",
        category: "custom",
        description: "fixture",
        program: "fixture",
        args: [],
        displayCommand: "fixture",
      },
    ],
  })
  const spawn = spyOn(runnerService, "startRunnerProcess").mockImplementation(
    (_root, _command, callbacks) => ({
      pid: 424242,
      interactive: false,
      write: () => {},
      stop: async () => callbacks.onExit({ code: null, signal: "SIGTERM", stopped: true }),
    }),
  )
  const ports = spyOn(runnerService, "discoverRunnerListeningPorts").mockResolvedValue([
    { groupId: 424242, pid: 424242, processName: "fixture", host: "127.0.0.1", port: 43210 },
  ])
  const opened: string[] = []
  try {
    tui = await testRender(<Runner active onOpenHttp={(url) => opened.push(url)} />, {
      width: 140,
      height: 36,
      kittyKeyboard: true,
    })
    await settle(() => focus() === "runner-command-list")
    await key("RETURN")
    await settle(() => ports.mock.calls.length > 0)
    await key("l")
    await settle(() => focus() === "runner-log-scroll")
    await key("h")
    expect(focus()).toBe("runner-command-list")
    expect(opened).toEqual([])
    await key("o", true)
    expect(opened).toEqual(["http://127.0.0.1:43210"])
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    ports.mockRestore()
    spawn.mockRestore()
    context.mockRestore()
  }
})
