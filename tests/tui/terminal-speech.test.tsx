import "./setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import { getUiSettings, updateUiSettings } from "../../packages/core/src/settings/theme"
import { useTerminalSessions } from "../../packages/feature-terminal/src/hooks/use-terminal-sessions"
import { agentProviderAdapter } from "../../packages/feature-terminal/src/services/agent-provider-adapters"
import * as integrated from "../../packages/feature-terminal/src/services/integrated-agent-terminal"
import * as speech from "../../packages/feature-terminal/src/services/terminal-tts"
import { TermAgentsPane } from "../../packages/feature-terminal/src/ui/TermAgentsPane"

const settings = getUiSettings()
let tui: TestRendererSetup | undefined
let api: ReturnType<typeof useTerminalSessions>
let startSpy:
  | ReturnType<typeof spyOn<typeof integrated, "startIntegratedAgentTerminal">>
  | undefined
let speechSpy: ReturnType<typeof spyOn<typeof speech, "enqueueTerminalTts">> | undefined
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  startSpy?.mockRestore()
  speechSpy?.mockRestore()
  updateUiSettings(settings)
  process.env.TUIMINAL_AGENT_TTS = "0"
})

function Fixture() {
  api = useTerminalSessions(true, { width: 100, height: 24 })
  return (
    <box style={{ width: "100%", height: "100%" }}>
      {api.sessions.map((session) => (
        <TermAgentsPane
          key={session.id}
          session={session}
          active={api.activeSessionId === session.id}
          toolActive
          visible={api.activeSessionId === session.id}
          appearanceKey="speech-test"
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

test.each(["codex", "claude", "opencode"] as const)(
  "%s launch events speak the actual reserved color and stop when the pane closes",
  async (provider) => {
    process.env.TUIMINAL_AGENT_TTS = "1"
    updateUiSettings({
      language: "pt-BR",
      terminalTts: { engine: "espeak-ng", completed: true, question: true },
    })
    const starts: Parameters<typeof integrated.startIntegratedAgentTerminal>[] = []
    const calls: Parameters<typeof speech.enqueueTerminalTts>[] = []
    startSpy = spyOn(integrated, "startIntegratedAgentTerminal").mockImplementation(
      async (...args) => {
        starts.push(args)
        return {
          pid: 12000 + starts.length,
          write() {},
          resize() {},
          stop: async () => {},
          close: async () => {},
        }
      },
    )
    speechSpy = spyOn(speech, "enqueueTerminalTts").mockImplementation(async (...args) => {
      calls.push(args)
      return "played"
    })
    tui = await testRender(<Fixture />, { width: 100, height: 24 })
    const adapter = agentProviderAdapter(provider)
    if (!adapter) throw new Error("Missing test provider")
    const command = adapter.createCommand({ kind: "local" }, process.env.TUIMINAL_WORKDIR)
    for (const sectionId of ["one", "two"]) {
      await act(async () => {
        api.launchCommand(command, { sectionId, folderId: "terminal", row: 0, column: 0 })
      })
      await tui.renderOnce()
    }
    expect(starts).toHaveLength(2)
    expect(api.sessions.map((session) => session.agentColor)).toEqual(["#F3C300", "#875692"])
    const first = starts[0]?.[2]
    const second = starts[1]?.[2]
    if (!first || !second) throw new Error("Missing started sessions")
    const firstEvents = provider === "opencode" ? first.openCode : first[provider]
    const secondEvents = provider === "opencode" ? second.openCode : second[provider]
    firstEvents.onSpeech?.({ id: "final", kind: "completed", text: "Concluído." })
    secondEvents.onSpeech?.({ id: "question", kind: "question", text: "Continuar?" })
    secondEvents.onSpeech?.({ id: "question", kind: "question", text: "Continuar?" })
    expect(calls.map((call) => call[1])).toEqual([
      "Amarelo falando: Concluído.",
      "Roxo falando: Continuar?",
    ])
    const firstId = api.sessions[0]?.id
    if (!firstId) throw new Error("Missing first pane")
    await act(async () => api.closeSession(firstId))
    firstEvents.onSpeech?.({ id: "late", kind: "completed", text: "Late" })
    expect(calls[0]?.[2].aborted).toBe(true)
    expect(calls).toHaveLength(2)
    secondEvents.onSpeech?.({ id: "approval", kind: "approval", text: "bun test" })
    expect(calls.at(-1)?.[1]).toBe("Roxo falando: Aprovação necessária. bun test")
    expect(api.sessions[0]?.agentColor).toBe("#875692")
  },
)
