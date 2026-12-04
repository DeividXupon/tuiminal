import {
  displayWidth,
  getLanguage,
  translateUi,
  truncateDisplay,
} from "@xupon/tuiminal-core/i18n/index"
import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { type AgentResumeThread, agentResumeTimestamp } from "../model/agent-resume-thread"
import { TerminalResumeTags } from "./TerminalResumeTags"

function resumeThreadPresentation(state: AgentResumeThread["state"]) {
  switch (state) {
    case "working":
      return {
        label: translateUi("Trabalhando"),
        marker: "●",
        color: COLORS.terminal,
      }
    case "blocked":
      return {
        label: translateUi("Bloqueado"),
        marker: "◆",
        color: COLORS.warning,
      }
    case "failed":
      return {
        label: translateUi("Falhou"),
        marker: "×",
        color: COLORS.danger,
      }
    default:
      return {
        label: translateUi("Ocioso"),
        marker: "○",
        color: COLORS.muted,
      }
  }
}

const relativeTimeFormats = new Map<string, Intl.RelativeTimeFormat>()

function idleDurationLabel(updatedAt: number, now: number) {
  if (updatedAt <= 0) return "—"
  const timestamp = agentResumeTimestamp(updatedAt)
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1_000))
  const language = getLanguage()
  let format = relativeTimeFormats.get(language)
  if (!format) {
    format = new Intl.RelativeTimeFormat(language, { style: "short", numeric: "always" })
    relativeTimeFormats.set(language, format)
  }
  if (seconds < 60) return format.format(-seconds, "second")
  if (seconds < 3_600) return format.format(-Math.floor(seconds / 60), "minute")
  if (seconds < 86_400) return format.format(-Math.floor(seconds / 3_600), "hour")
  return format.format(-Math.floor(seconds / 86_400), "day")
}

function resumeThreadStateLabel(thread: AgentResumeThread, now: number) {
  const presentation = resumeThreadPresentation(thread.state)
  return thread.state === "idle"
    ? idleDurationLabel(thread.updatedAt, now)
    : `${presentation.marker} ${presentation.label}`
}

export function TerminalResumeThreadRow({
  thread,
  active,
  width,
  now,
  backgroundColor,
  onSelect,
}: {
  thread: AgentResumeThread
  active: boolean
  width: number
  now: number
  backgroundColor: string
  onSelect?: (thread: AgentResumeThread) => void
}) {
  const presentation = resumeThreadPresentation(thread.state)
  const contentWidth = Math.max(1, width - 2)
  const state = resumeThreadStateLabel(thread, now)
  const stateWidth = Math.min(displayWidth(state), Math.max(0, Math.floor((contentWidth - 1) / 2)))
  const titleWidth = Math.max(1, contentWidth - stateWidth - 1)
  const summary = thread.preview || translateUi("Sem mensagens enviadas")
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: row selection is also available through arrows and Enter.
    <box
      id={`terminal-resume-thread-${thread.id}`}
      onMouseDown={() => onSelect?.(thread)}
      style={{
        height: 3,
        marginBottom: 1,
        flexShrink: 0,
        flexDirection: "row",
        overflow: "hidden",
        backgroundColor: active ? COLORS.panelRaised : backgroundColor,
      }}
    >
      <text
        id={`terminal-resume-selection-${thread.id}`}
        content={active ? "▸ " : "  "}
        wrapMode="none"
        style={{ width: 2, height: 3, flexShrink: 0, fg: COLORS.focus }}
      />
      <box style={{ height: 3, minWidth: 1, flexGrow: 1, flexDirection: "column" }}>
        <box style={{ height: 1, flexShrink: 0, flexDirection: "row" }}>
          <text
            id={`terminal-resume-title-${thread.id}`}
            content={truncateDisplay(thread.title, titleWidth)}
            wrapMode="none"
            style={{
              width: titleWidth,
              flexShrink: 0,
              fg: active ? COLORS.focus : COLORS.text,
            }}
          />
          <text
            id={`terminal-resume-state-${thread.id}`}
            content={stateWidth ? ` ${truncateDisplay(state, stateWidth)}` : ""}
            wrapMode="none"
            style={{ flexShrink: 0, fg: presentation.color }}
          />
        </box>
        <TerminalResumeTags thread={thread} width={contentWidth} />
        <text
          id={`terminal-resume-detail-${thread.id}`}
          content={truncateDisplay(summary, contentWidth)}
          wrapMode="none"
          style={{ height: 1, flexShrink: 0, fg: COLORS.muted }}
        />
      </box>
    </box>
  )
}

export function TerminalAgentResponsePanel({ thread }: { thread: AgentResumeThread }) {
  return (
    <box
      id="terminal-agent-response-panel"
      style={{
        height: thread.gitBranch ? 5 : 4,
        flexShrink: 0,
        backgroundColor: COLORS.panelAlt,
        overflow: "hidden",
      }}
    >
      <box style={{ height: 1, flexShrink: 0, flexDirection: "row" }}>
        <text
          content={`${translateUi("Última resposta")} · ${thread.title}`}
          wrapMode="none"
          style={{ flexGrow: 1, fg: COLORS.terminal }}
        />
      </box>
      {thread.gitBranch && (
        <text
          id="terminal-agent-response-branch"
          content={`⎇ ${thread.gitBranch}`}
          wrapMode="none"
          style={{ height: 1, flexShrink: 0, fg: COLORS.muted }}
        />
      )}
      <text
        id="terminal-agent-response-text"
        content={thread.lastResponse || translateUi("Nenhuma resposta disponível.")}
        wrapMode="word"
        style={{
          height: 3,
          overflow: "hidden",
          fg: thread.lastResponse ? COLORS.focus : COLORS.muted,
        }}
      />
    </box>
  )
}
