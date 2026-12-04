import "./setup"
import { afterEach, expect, mock, spyOn, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import { useTerminalSessions } from "../../packages/feature-terminal/src/hooks/use-terminal-sessions"
import { AGENT_RECONNECT_DELAY_MS as delay } from "../../packages/feature-terminal/src/model/agent-reconnect"
import { EMPTY_AGENT_MESSAGE_TURN_DETAIL } from "../../packages/feature-terminal/src/model/agent-message-history"
import type { AgentProviderId } from "../../packages/feature-terminal/src/model/agent-provider"
import { agentProviderAdapter } from "../../packages/feature-terminal/src/services/agent-provider-adapters"
import * as integrated from "../../packages/feature-terminal/src/services/integrated-agent-terminal"
import type { TermAgentsProcessHandle } from "../../packages/feature-terminal/src/services/terminal"
import { TermAgentsPane } from "../../packages/feature-terminal/src/ui/TermAgentsPane"

type Start = Parameters<typeof integrated.startIntegratedAgentTerminal>
let tui: TestRendererSetup | undefined
let api: ReturnType<typeof useTerminalSessions>
let startSpy:
  | ReturnType<typeof spyOn<typeof integrated, "startIntegratedAgentTerminal">>
  | undefined
let intervalSpy: ReturnType<typeof spyOn<typeof globalThis, "setInterval">> | undefined
let clockSpy: ReturnType<typeof spyOn<typeof Date, "now">> | undefined
let now = 1_000_000
const polls: Array<() => void> = []
const starts: Start[] = []
const handles: TermAgentsProcessHandle[] = []
let retiring: Promise<void> | undefined
let failReplacement = false

afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  startSpy?.mockRestore()
  intervalSpy?.mockRestore()
  clockSpy?.mockRestore()
  polls.length = starts.length = handles.length = 0
  retiring = undefined
  failReplacement = false
  now = 1_000_000
})

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("Missing reconnect fixture value")
  return value
}

function Fixture() {
  api = useTerminalSessions(true, { width: 110, height: 26 })
  return (
    <box style={{ width: "100%", height: "100%" }}>
      {api.sessions.map((session) => (
        <TermAgentsPane
          key={session.id}
          session={session}
          active={api.activeSessionId === session.id}
          toolActive
          visible={api.activeSessionId === session.id}
          appearanceKey="fixture"
          paletteSequence=""
          layout={{
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            borderTop: false,
            borderLeft: false,
          }}
          onActivate={api.activateSession}
          onReady={api.terminalReady}
          onGone={api.terminalGone}
          onInput={api.terminalInput}
          onResize={api.terminalResize}
        />
      ))}
    </box>
  )
}

async function mount(provider: AgentProviderId = "codex", remote = false) {
  clockSpy = spyOn(Date, "now").mockImplementation(() => now)
  const originalInterval = globalThis.setInterval
  intervalSpy = spyOn(globalThis, "setInterval").mockImplementation(((
    ...args: Parameters<typeof setInterval>
  ) => {
    if (args[1] === 1_000) polls.push(args[0] as () => void)
    return originalInterval(...args)
  }) as typeof setInterval)
  startSpy = spyOn(integrated, "startIntegratedAgentTerminal").mockImplementation(
    async (...args) => {
      starts.push(args)
      if (failReplacement && starts.length > 1) throw new Error("fixture: server unavailable")
      const handle: TermAgentsProcessHandle = {
        pid: 10_000 + starts.length,
        write: mock(() => {}),
        resize: () => {},
        stop: mock(async () => {
          await retiring
        }),
        close: mock(async () => {}),
        ...(provider === "claude" && remote ? { retainCloseAfterExit: true } : {}),
      }
      handles.push(handle)
      args[1].onData(new TextEncoder().encode("Connected fixture\r\n"))
      return handle
    },
  )
  tui = await testRender(<Fixture />, { width: 110, height: 26 })
  const target = remote
    ? {
        kind: "remote" as const,
        profile: { id: "fixture-server", name: "Fixture", host: "fixture-alias" },
      }
    : { kind: "local" as const }
  const command = required(agentProviderAdapter(provider)).createCommand(
    target,
    remote ? "/fixture/remote" : process.env.TUIMINAL_WORKDIR,
  )
  await act(async () =>
    api.launchCommand(command, { sectionId: "fixture", folderId: "terminal", row: 0, column: 0 }),
  )
  await tui.renderOnce()
  expect(starts).toHaveLength(1)
  const events = required(starts[0])[2]
  const thread = {
    threadId: "original-thread",
    state: "idle" as const,
    latestTurnStatus: null,
    waitingOnApproval: false,
  }
  await act(async () => {
    if (provider === "opencode") events.openCode.onActiveSessionChanged?.(thread.threadId)
    else events[provider].onHydrated?.(thread)
  })
  return {
    id: required(api.sessions[0]).id,
    events: provider === "opencode" ? events.openCode : events[provider],
  }
}

async function advance(milliseconds: number) {
  now += milliseconds
  await act(async () => {
    for (const poll of [...polls]) poll()
  })
  await tui?.renderOnce()
}

for (const provider of ["codex", "claude", "opencode"] as const) {
  for (const remote of [false, true]) {
    test(`${provider} ${remote ? "remote" : "local"} resumes the exact conversation after three minutes, preserving its pane`, async () => {
      const { id, events } = await mount(provider, remote)
      const original = required(api.sessions[0])
      const terminal = api.terminalRefs.current.get(id)
      api.terminalInput(id, new TextEncoder().encode("unsent draft"))
      terminal?.blur()
      const retired = Promise.withResolvers<void>()
      retiring = retired.promise
      events.onConnectionState?.(false)
      await advance(delay - 1)
      expect(starts).toHaveLength(1)
      await advance(1)
      expect(starts).toHaveLength(1)
      expect(tui?.captureCharFrame()).toContain("Reabrindo conversa…")
      expect(tui?.captureCharFrame()).toContain("Sem conexão há 3 minutos.")
      expect(required(handles[0]).stop).toHaveBeenCalledTimes(1)
      expect(required(handles[0]).close).not.toHaveBeenCalled()
      retiring = undefined
      await act(async () => retired.resolve())
      await tui?.renderOnce()
      expect(starts).toHaveLength(2)
      expect(required(starts[1])[0]).toEqual({
        ...required(starts[0])[0],
        resumeThreadId: "original-thread",
      })
      expect(required(starts[1])[1].cwd).toBe(required(starts[0])[1].cwd)
      expect(required(starts[1])[1].remote).toEqual(required(starts[0])[1].remote)
      expect(api.terminalRefs.current.get(id)).toBe(terminal)
      expect(terminal?.focused).toBe(false)
      expect(api.sessions[0]).toMatchObject({
        id,
        sectionId: original.sectionId,
        folderId: original.folderId,
        status: "running",
        reconnecting: false,
      })
      expect(tui?.captureCharFrame()).not.toContain("Reabrindo conversa…")
      expect(required(handles[1]).write).not.toHaveBeenCalled()
    })
  }
}

test("the reported Codex screen failure triggers recovery even without a transport callback", async () => {
  await mount()
  required(starts[0])[1].onData(
    new TextEncoder().encode(
      "\x1bc■ Automatic reconnect could not restore this session. Your draft is still editable.\r\n• Reconnect failed — check the endpoint, then relaunch (14m 09s)",
    ),
  )
  await advance(0)
  await advance(delay)
  expect(starts).toHaveLength(2)
})

test("healthy quiet, recovered connections and closed panes never reopen", async () => {
  const { id, events } = await mount()
  await advance(delay * 10)
  expect(starts).toHaveLength(1)
  events.onConnectionState?.(false)
  await advance(delay - 1)
  events.onConnectionState?.(true)
  await advance(delay)
  expect(starts).toHaveLength(1)
  events.onConnectionState?.(false)
  await act(async () => api.closeSession(id))
  await advance(delay)
  expect(starts).toHaveLength(1)
  expect(api.sessions).toHaveLength(0)
})

test("a failed replacement leaves an actionable error and does not loop", async () => {
  const { events } = await mount()
  failReplacement = true
  events.onConnectionState?.(false)
  await advance(delay)
  expect(starts).toHaveLength(2)
  expect(api.sessions[0]?.status).toBe("failed")
  expect(tui?.captureCharFrame()).toContain("fixture: server unavailable")
  expect(tui?.captureCharFrame()).not.toContain("Reabrindo conversa…")
  await advance(delay * 10)
  expect(starts).toHaveLength(2)
})

test("closing during retirement cancels the replacement", async () => {
  const { id, events } = await mount()
  const retired = Promise.withResolvers<void>()
  retiring = retired.promise
  events.onConnectionState?.(false)
  await advance(delay)
  await act(async () => api.closeSession(id))
  retiring = undefined
  await act(async () => retired.resolve())
  await advance(delay)
  expect(starts).toHaveLength(1)
  expect(api.sessions).toHaveLength(0)
})

test("a disconnected client that exits unexpectedly still resumes, while a clean exit cancels recovery", async () => {
  const { events } = await mount()
  events.onConnectionState?.(false)
  await act(async () => required(starts[0])[1].onExit({ code: 1, signal: null, stopped: false }))
  expect(api.sessions[0]?.status).toBe("failed")
  await advance(delay)
  expect(starts).toHaveLength(2)
  required(starts[1])[2].codex.onConnectionState?.(false)
  await act(async () => required(starts[1])[1].onExit({ code: 0, signal: null, stopped: false }))
  await advance(delay)
  expect(starts).toHaveLength(2)
  expect(api.sessions).toHaveLength(0)
})

test("a clean exit removes a remote agent without explicitly closing its persistent session", async () => {
  const { id } = await mount("claude", true)
  const handle = required(handles[0])
  const options = required(starts[0])[1]
  await act(async () => options.onExit({ code: 0, signal: null, stopped: false }))
  expect(api.sessions).toHaveLength(0)
  expect(api.processHandles.current.has(id)).toBe(false)
  expect(handle.close).not.toHaveBeenCalled()
  expect(handle.stop).not.toHaveBeenCalled()
})

test("an agent that exits during startup leaves the remaining pane selected", async () => {
  const { id } = await mount()
  const cancelLaunch = mock(async () => {})
  required(startSpy).mockImplementationOnce(async (_integration, options) => {
    options.onExit({ code: 0, signal: null, stopped: false })
    return { ...required(handles[0]), cancelLaunch }
  })
  const command = required(agentProviderAdapter("codex")).createCommand(
    { kind: "local" },
    process.env.TUIMINAL_WORKDIR,
  )
  await act(async () =>
    api.launchCommand(command, { sectionId: "second", folderId: "terminal", row: 0, column: 0 }),
  )
  await tui?.renderOnce()
  expect(api.sessions.map((session) => session.id)).toEqual([id])
  expect(api.activeSessionId).toBe(id)
  expect(cancelLaunch).not.toHaveBeenCalled()
})

test("failure to retire the old process never creates a second client", async () => {
  const { events } = await mount()
  required(handles[0]).stop = mock(async () => {
    throw new Error("fixture: retirement failed")
  })
  events.onConnectionState?.(false)
  await advance(delay)
  expect(starts).toHaveLength(1)
  expect(api.sessions[0]?.status).toBe("failed")
  expect(tui?.captureCharFrame()).toContain("fixture: retirement failed")
  await advance(delay)
  expect(starts).toHaveLength(1)
})

test("Claude's in-memory history survives empty startup snapshots during recovery", async () => {
  const { id, events } = await mount("claude")
  const message = {
    ...EMPTY_AGENT_MESSAGE_TURN_DETAIL,
    id: "saved-message",
    turnId: "saved-turn",
    text: "saved prompt",
    sentAt: now,
    durationMs: 100,
    status: "completed" as const,
    hasImage: false,
    hasAudio: false,
    hasSkill: false,
    model: null,
    effort: null,
    serviceTier: null,
  }
  await act(async () => events.onUserMessageHistory([message], true))
  events.onConnectionState?.(false)
  await advance(delay)
  await act(async () => required(starts[1])[2].claude.onUserMessageHistory([], true))
  expect(api.agentMessages.get(id)?.map((row) => row.id)).toEqual(["saved-message"])
})
