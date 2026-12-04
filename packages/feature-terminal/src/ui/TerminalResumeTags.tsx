import { displayWidth, translateUi, truncateDisplay } from "@xupon/tuiminal-core/i18n/index"
import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { Fragment } from "react"
import { agentProvider } from "../model/agent-provider"
import type { AgentResumeThread } from "../model/agent-resume-thread"
import { AgentProviderWordmark } from "./AgentProviderWordmark"

export function TerminalResumeTags({
  thread,
  width,
}: {
  thread: AgentResumeThread
  width: number
}) {
  const remote = Boolean(thread.remoteProfileId)
  const providerId = thread.providerId ?? "codex"
  const location = remote
    ? `${translateUi("Remoto")}: ${thread.remoteProfileName || thread.remoteProfileId}`
    : translateUi("Local")
  const tags = [
    {
      kind: "provider",
      label: agentProvider(providerId).label,
      color: COLORS.text,
      background: providerId === "claude" ? COLORS.databaseEditedBg : COLORS.panelAlt,
    },
    {
      kind: "project",
      label: thread.projectName || thread.cwd || "—",
      color: COLORS.text,
      background: COLORS.panelAlt,
    },
    {
      kind: "location",
      label: location,
      color: remote ? COLORS.database : COLORS.success,
      background: remote ? COLORS.databaseSelectionBg : COLORS.diffAddedBg,
    },
  ]
  const padding = width >= 11 ? 1 : 0
  const gap = width >= 5 ? 1 : 0
  const available = Math.max(3, width - padding * 6 - gap * 2)
  const widths = tags.map((tag) => Math.min(displayWidth(tag.label), available))
  while (widths.reduce((total, value) => total + value, 0) > available) {
    const project = widths[1] ?? 1
    const location = widths[2] ?? 1
    const index = Math.max(project, location) > 1 ? (project >= location ? 1 : 2) : 0
    widths[index] = Math.max(1, (widths[index] ?? 1) - 1)
  }
  return (
    <box
      id={`terminal-resume-origin-${thread.id}`}
      style={{ width, height: 1, flexShrink: 0, flexDirection: "row", overflow: "hidden" }}
    >
      {tags.map((tag, index) => (
        <Fragment key={tag.kind}>
          {index > 0 && (
            <box style={{ width: gap, minWidth: gap, flexGrow: index === 2 ? 1 : 0 }} />
          )}
          <text
            id={`terminal-resume-${tag.kind}-${thread.id}`}
            wrapMode="none"
            style={{ height: 1, flexShrink: 0, fg: tag.color, bg: tag.background }}
          >
            {" ".repeat(padding)}
            {tag.kind === "provider" ? (
              <AgentProviderWordmark
                providerId={providerId}
                label={truncateDisplay(tag.label, widths[index] ?? 1)}
              />
            ) : (
              truncateDisplay(tag.label, widths[index] ?? 1)
            )}
            {" ".repeat(padding)}
          </text>
        </Fragment>
      ))}
    </box>
  )
}
