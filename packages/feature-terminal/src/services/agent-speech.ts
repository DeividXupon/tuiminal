import { getLanguage, translateUi } from "@xupon/tuiminal-core/i18n/index"
import { getUiSettings, terminalTtsTarget } from "@xupon/tuiminal-core/settings/theme"
import { AGENT_COLOR_NAMES } from "../model/agent-colors"
import type { AgentSpeechEvent } from "../model/agent-speech"
import { enqueueTerminalTts } from "./terminal-tts"

export function createAgentSpeechObserver(
  color: () => string | undefined,
  signal: AbortSignal,
  enqueue = enqueueTerminalTts,
) {
  const seen = new Set<string>()
  return (event: AgentSpeechEvent) => {
    if (signal.aborted || seen.has(event.id)) return
    seen.add(event.id)
    const oldest = seen.values().next().value
    if (seen.size > 512 && oldest !== undefined) seen.delete(oldest)
    const settings = getUiSettings().terminalTts
    const kind = event.kind === "completed" ? "completed" : "question"
    const target = terminalTtsTarget(settings)
    if (process.env.TUIMINAL_AGENT_TTS === "0" || !target || !settings[kind]) return
    const language = getLanguage()
    const name = AGENT_COLOR_NAMES[color() ?? ""] ?? "Agente"
    const fallback =
      event.kind === "approval" ? "Aprovação necessária." : "Aguardando sua resposta."
    const content =
      event.kind === "approval"
        ? `${translateUi(fallback, language)} ${event.text.trim()}`.trim()
        : event.text.trim() || translateUi(fallback, language)
    const speech = `${translateUi(name, language)} ${translateUi("falando:", language)} ${content}`
    const enabled = () => {
      const current = getUiSettings().terminalTts
      return (
        current.engine === settings.engine &&
        (typeof target === "string" || current.bashFunction === target.bashFunction) &&
        current[kind] &&
        !signal.aborted
      )
    }
    void enqueue(target, speech, signal, language, enabled).catch(() => undefined)
  }
}
