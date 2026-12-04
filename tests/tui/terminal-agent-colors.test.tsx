import "./setup"
import { afterEach, expect, test } from "bun:test"
import { RGBA } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act, useState } from "react"
import { displayWidth } from "../../packages/core/src/i18n/index"
import { COLORS, getUiSettings, updateUiSettings } from "../../packages/core/src/settings/theme"
import { useAgentColors } from "../../packages/feature-terminal/src/hooks/use-agent-colors"
import type {
  AgentActivity,
  AgentStatus,
} from "../../packages/feature-terminal/src/model/agent-state"
import type { TerminalSession } from "../../packages/feature-terminal/src/model/sessions"
import { TerminalAgentList } from "../../packages/feature-terminal/src/ui/TerminalAgentList"
import { agentQuestionBackground } from "../../packages/feature-terminal/src/rendering/agent-question-pulse"

let tui: TestRendererSetup | undefined
const originalSettings = getUiSettings()
afterEach(() => {
  act(() => tui?.renderer.destroy())
  tui = undefined
  updateUiSettings(originalSettings)
})

function session(id: string): TerminalSession & { agent: AgentStatus } {
  return {
    id,
    sectionId: id,
    folderId: "terminal",
    row: 0,
    column: 0,
    title: id,
    kind: "shell",
    label: "Terminal",
    shortLabel: "TTY",
    displayCommand: "sh",
    command: ["sh"],
    accent: COLORS.terminal,
    status: "running",
    pid: 123,
    exitCode: null,
    startedAt: 0,
    agent: { key: id, label: "Codex", profile: "codex", state: "done", activity: null },
    agentIntegration: { providerId: "codex", transport: "app-server" },
  }
}

function expectColor(rowId: string, text: string, color: string) {
  if (!tui) throw new Error("Missing test renderer")
  const row = tui.renderer.root.findDescendantById(rowId)
  if (!row) throw new Error(`Missing row: ${rowId}`)
  const span = tui.captureSpans().lines[row.screenY]?.spans.find((span) => span.text.includes(text))
  expect(span?.fg.toInts()).toEqual(RGBA.fromHex(color).toInts())
}

for (const colorMode of ["dark", "light"] as const) {
  test.each([false, true])(
    `status contrast in ${colorMode} theme (compact=%s)`,
    async (compact) => {
      updateUiSettings({ colorMode, palette: "prime", language: "pt-BR" })
      const cases = [
        {
          id: "yellow",
          color: "#F3C300",
          background: "#000000",
          state: "done",
          text: "✓ Concluído",
        },
        {
          id: "purple",
          color: "#875692",
          background: "#FFFFFF",
          state: "blocked",
          text: "! Aguardando",
        },
        {
          id: "olive",
          color: "#2B3D26",
          background: "#FFFFFF",
          state: "working",
          text: "⠋ Trabalhando",
        },
      ] as const
      const idle = { ...session("idle"), agentColor: "#875692" }
      idle.agent.state = "idle"
      tui = await testRender(
        <box style={{ backgroundColor: COLORS.canvas }}>
          <TerminalAgentList
            sessions={[
              ...cases.map(({ id, color, state }) => {
                const current = session(id)
                return { ...current, agentColor: color, agent: { ...current.agent, state } }
              }),
              idle,
            ]}
            compact={compact}
            frame={0}
            activeSessionId="olive"
            width={32}
            height={20}
            onActivate={() => {}}
          />
        </box>,
        { width: 32, height: 20 },
      )
      await tui.renderOnce()
      for (const { id, color, background, text } of cases) {
        const row = tui.renderer.root.findDescendantById(`terminal-agent-${id}`)
        if (!row) throw new Error(`Missing agent: ${id}`)
        const badge = (tui.captureSpans().lines[row.screenY]?.spans ?? []).filter(
          (span) => span.bg.toInts().join() === RGBA.fromHex(background).toInts().join(),
        )
        // Only the marker and status text receive this background, never the row's spare cells.
        expect(badge.map((span) => span.text).join("")).toBe(text)
        for (const span of badge) expect(span.fg.toInts()).toEqual(RGBA.fromHex(color).toInts())
      }
      const idleRow = tui.renderer.root.findDescendantById("terminal-agent-idle")
      if (!idleRow) throw new Error("Missing idle agent")
      const idleSpans = tui.captureSpans().lines[idleRow.screenY]?.spans ?? []
      const idleStatus = idleSpans.find((span) => span.text.includes("Ocioso"))
      expect(idleStatus?.fg.toInts()).toEqual(RGBA.fromHex("#875692").toInts())
      expect(idleStatus?.bg.toInts()).toEqual(RGBA.fromHex("#FFFFFF").toInts())
    },
  )
}

test("status colors survive closing, reordering, compact layout and sidebar remounts", async () => {
  let updateSessions: (sessions: TerminalSession[]) => void = () => {}
  let showList: (visible: boolean) => void = () => {}
  let setCompact: (compact: boolean) => void = () => {}
  const first = session("first")
  const second = session("second")
  function Fixture() {
    const [sessions, setSessions] = useState<TerminalSession[]>([first, second])
    const [visible, setVisible] = useState(true)
    const [compact, changeCompact] = useState(false)
    updateSessions = setSessions
    showList = setVisible
    setCompact = changeCompact
    // The workspace owns these assignments while either sidebar can remount.
    const coloredSessions = useAgentColors(sessions)
    return visible ? (
      <TerminalAgentList
        sessions={coloredSessions}
        compact={compact}
        frame={0}
        activeSessionId={null}
        width={32}
        height={16}
        onActivate={() => {}}
      />
    ) : null
  }
  tui = await testRender(<Fixture />, { width: 32, height: 16 })
  await tui.renderOnce()
  expectColor("terminal-agent-first", "✓ Concluído", "#F3C300")
  expectColor("terminal-agent-second", "✓ Concluído", "#875692")
  await act(async () => updateSessions([second]))
  await tui.renderOnce()
  expectColor("terminal-agent-second", "✓ Concluído", "#875692")
  await act(async () => showList(false))
  await act(async () => showList(true))
  await tui.renderOnce()
  expectColor("terminal-agent-second", "✓ Concluído", "#875692")
  const third = session("third")
  await act(async () => updateSessions([third, second]))
  await tui.renderOnce()
  expectColor("terminal-agent-third", "✓ Concluído", "#F3C300")
  expectColor("terminal-agent-second", "✓ Concluído", "#875692")
  await act(async () => setCompact(true))
  await tui.renderOnce()
  expectColor("terminal-agent-second", "✓", "#875692")
  expectColor("terminal-agent-status-second", "Concluído", "#875692")
  await act(async () =>
    updateSessions([{ ...second, agent: { ...second.agent, state: "idle" } }, third]),
  )
  await tui.renderOnce()
  expectColor("terminal-agent-second", "○", "#875692")
  expectColor("terminal-agent-status-second", "Ocioso", "#875692")
  await act(async () => updateSessions([second, third]))
  await tui.renderOnce()
  expectColor("terminal-agent-status-second", "Concluído", "#875692")
})

test("each activity pulses in its agent's color and returns to gray between pulses", async () => {
  let setActivity: (activity: AgentActivity) => void = () => {}
  let setFrame: (frame: number) => void = () => {}
  let setIdle: (idle: boolean) => void = () => {}
  function Fixture() {
    const [activity, changeActivity] = useState<AgentActivity>("thinking")
    const [frame, changeFrame] = useState(0)
    const [idle, changeIdle] = useState(false)
    setActivity = changeActivity
    setFrame = changeFrame
    setIdle = changeIdle
    const second = session("second")
    second.agent = { ...second.agent, state: idle ? "idle" : "working", activity }
    return (
      <TerminalAgentList
        sessions={[session("first"), second]}
        frame={frame}
        activeSessionId={null}
        width={32}
        height={16}
        onActivate={() => {}}
      />
    )
  }
  tui = await testRender(<Fixture />, { width: 32, height: 16 })
  const activities = [
    ["thinking", "..."],
    ["coding", "{}"],
    ["running", ">_"],
    ["writing", "txt"],
    ["tooling", "●"],
  ] as const
  for (const [activity, marker] of activities) {
    await act(async () => {
      setActivity(activity)
      setFrame(0)
    })
    await tui.renderOnce()
    for (const [, candidate] of activities)
      expectColor(
        "terminal-agent-activity-second",
        candidate,
        candidate === marker ? "#875692" : COLORS.border,
      )
    await act(async () => setFrame(3))
    await tui.renderOnce()
    expectColor("terminal-agent-activity-second", marker, COLORS.muted)
  }
  await act(async () => {
    setIdle(true)
    setFrame(0)
  })
  await tui.renderOnce()
  expectColor("terminal-agent-second", "○ Ocioso", "#875692")
  for (const [, marker] of activities)
    expectColor("terminal-agent-activity-second", marker, COLORS.border)
})

test.each([false, true])(
  "question pulses retain timing and stop when answered (async=%s)",
  async (asynchronous) => {
    const first = { ...session("first"), agentColor: "#F3C300" }
    first.agent.state = asynchronous ? "working" : "blocked"
    first.agent.activity = asynchronous ? "writing" : null
    first.agent.pendingInput = asynchronous
    const second = { ...session("second"), agentColor: "#875692" }
    second.agent.state = "idle"
    let update: (patch: Partial<typeof initial>) => void = () => {}
    const initial = { frame: 20, sessions: [first, second], selected: "first", compact: false }
    function Fixture() {
      const [state, setState] = useState(initial)
      update = (patch) => setState((current) => ({ ...current, ...patch }))
      return (
        <box style={{ backgroundColor: COLORS.canvas }}>
          <TerminalAgentList
            sessions={state.sessions}
            compact={state.compact}
            titleFrame={Math.floor(state.frame)}
            questionFrame={state.frame}
            frame={Math.floor(state.frame) % 10}
            activeSessionId={state.selected}
            width={32}
            height={16}
            onActivate={() => {}}
          />
        </box>
      )
    }
    tui = await testRender(<Fixture />, { width: 32, height: 16 })
    const expectBackground = (id: string, color: string) => {
      const row = tui?.renderer.root.findDescendantById(`terminal-agent-${id}`)
      if (!row) throw new Error(`Missing agent: ${id}`)
      let column = 0
      const span = tui?.captureSpans().lines[row.screenY]?.spans.find((current) => {
        column += displayWidth(current.text)
        return column > row.screenX + row.width - 1
      })
      expect(span?.bg.toInts()).toEqual(RGBA.fromHex(color).toInts())
    }
    const paint = async (patch: Partial<typeof initial>) => {
      await act(async () => update(patch))
      await tui?.renderOnce()
    }
    await tui.renderOnce()
    expectColor("terminal-agent-primary-first", "Aguardando", first.agentColor)
    expectBackground("first", agentQuestionBackground(first.agentColor, COLORS.panelRaised))
    expectBackground("second", COLORS.canvas)
    await paint({ frame: 20.5 })
    expectBackground("first", agentQuestionBackground(first.agentColor, COLORS.panelRaised, 0.5))
    await paint({ frame: 21 })
    expectBackground("first", COLORS.panelRaised)
    const waitingSecond = { ...second, agent: { ...second.agent, state: "blocked" as const } }
    await paint({ sessions: [{ ...first, title: "Metadata update" }, waitingSecond] })
    expectBackground("first", COLORS.panelRaised)
    expectBackground("second", agentQuestionBackground(second.agentColor, COLORS.canvas))
    await paint({ frame: 22 })
    expectBackground("first", agentQuestionBackground(first.agentColor, COLORS.panelRaised))
    expectBackground("second", COLORS.canvas)
    await paint({ frame: 31, selected: "second", compact: true })
    expectColor("terminal-agent-status-first", "Aguardando", first.agentColor)
    expectBackground(
      "first",
      agentQuestionBackground(first.agentColor, COLORS.canvas, 0.0669872981),
    )
    await paint({ frame: 32 })
    expectBackground("first", COLORS.canvas)
    expectBackground(
      "second",
      agentQuestionBackground(second.agentColor, COLORS.panelRaised, 0.0669872981),
    )
    await paint({ frame: 38 })
    expectBackground("first", agentQuestionBackground(first.agentColor, COLORS.canvas))
    expectBackground(
      "second",
      agentQuestionBackground(second.agentColor, COLORS.panelRaised, 0.9330127019),
    )
    await paint({
      sessions: [
        {
          ...first,
          agent: { ...first.agent, state: asynchronous ? "working" : "idle", pendingInput: false },
        },
        second,
      ],
    })
    expectBackground("first", COLORS.canvas)
    expectBackground("second", COLORS.panelRaised)
    expectColor(
      "terminal-agent-status-first",
      asynchronous ? "Escrevendo" : "Ocioso",
      first.agentColor,
    )
    await paint({ frame: 45 })
    expectBackground("first", COLORS.canvas)
    await paint({ sessions: [first, second] })
    expectBackground("first", agentQuestionBackground(first.agentColor, COLORS.canvas))
    if (asynchronous) {
      await paint({
        sessions: [
          {
            ...first,
            agent: { ...first.agent, state: "done", activity: null, pendingInput: false },
          },
          second,
        ],
      })
      expectColor("terminal-agent-status-first", "Concluído", first.agentColor)
      expectColor("terminal-agent-status-first", "✓", first.agentColor)
      expectBackground("first", COLORS.canvas)
    }
  },
)
