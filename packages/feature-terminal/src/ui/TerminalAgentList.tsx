import type { ScrollBoxRenderable } from "@opentui/core"
import { Button } from "@tuiparts/react/button"
import { displayWidth, translateUi, truncateDisplay } from "@xupon/tuiminal-core/i18n/index"
import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { BRAND_COLOR } from "@xupon/tuiminal-core/ui/brand"
import { useEffect, useRef } from "react"
import { useAgentColors } from "../hooks/use-agent-colors"
import { useAgentQuestionBackground } from "../hooks/use-agent-question-background"
import { isAgentProviderId } from "../model/agent-provider"
import { agentHasPendingInput } from "../model/agent-state"
import {
  agentSessionHasCapability,
  isLocalhostAgentSession,
  isRemoteAgentSession,
  orderedRunningAgents,
  type TerminalSession,
} from "../model/sessions"
import { agentPresentation, codexActivityIndicators } from "../rendering/agent-presentation"
import { agentStatusBackground } from "../rendering/agent-colors"
import { agentTaskTitleWidth } from "../rendering/agent-title-marquee"
import { AgentProviderWordmark } from "./AgentProviderWordmark"
import { TerminalAgentTaskTitle } from "./TerminalAgentTaskTitle"
import { TerminalShortcutText } from "./TerminalShortcut"

function agentPrimaryColor(
  compact: boolean,
  taskTitle: string | null | undefined,
  selected: boolean,
) {
  if (compact && taskTitle) return COLORS.focus
  return selected ? COLORS.text : COLORS.muted
}

function agentRowLayout(
  session: TerminalSession,
  agent: NonNullable<TerminalSession["agent"]>,
  status: ReturnType<typeof agentPresentation>,
  frame: number,
  compact: boolean,
  selected: boolean,
  width: number,
  shortcutWidth: number,
) {
  const primary = compact ? (agent.taskTitle ?? agent.label) : status.shortLabel
  const trailing = compact ? status.shortLabel : agent.label
  const trailingWidth = Math.min(
    displayWidth(trailing),
    compact
      ? Math.max(5, width - 14)
      : Math.max(3, width - displayWidth(primary) - 6 - shortcutWidth),
  )
  const showActivity = !compact && agentSessionHasCapability(session, "structured-activity")
  return {
    primary,
    trailing,
    trailingWidth,
    primaryColor: compact ? agentPrimaryColor(compact, agent.taskTitle, selected) : status.color,
    trailingColor: compact ? status.color : selected ? COLORS.text : COLORS.muted,
    showActivity,
    rowHeight: compact ? 1 : 1 + Number(Boolean(agent.taskTitle)) + Number(showActivity),
    activityIndicators: showActivity
      ? codexActivityIndicators(agent.state, agent.activity, frame)
      : [],
    trailingId: compact ? "status" : "provider",
  }
}

function activityIndicatorColor(active: boolean, bright: boolean, color: string) {
  if (!active) return COLORS.border
  return bright ? color : COLORS.muted
}

function TerminalAgentRow({
  compact,
  frame,
  titleFrame,
  questionFrame,
  session,
  selected,
  cursor,
  shortcut,
  width,
  onActivate,
}: {
  compact: boolean
  frame: number
  titleFrame: number
  questionFrame: number
  session: TerminalSession
  selected: boolean
  cursor: boolean
  shortcut?: string | undefined
  width: number
  onActivate: (id: string) => void
}) {
  const backgroundColor = useAgentQuestionBackground(session, questionFrame, selected || cursor)
  const agent = session.agent
  if (!agent) return null
  const visibleState = agentHasPendingInput(agent) ? "blocked" : agent.state
  const status = agentPresentation(visibleState, frame, agent.activity, session.agentColor)
  const statusBackground =
    visibleState === "unknown" ? "transparent" : agentStatusBackground(status.color)
  const cursorRail = cursor ? "▌" : " "
  const shortcutWidth = shortcut ? displayWidth(shortcut) : 0
  const layout = agentRowLayout(
    session,
    agent,
    status,
    frame,
    compact,
    selected,
    width,
    shortcutWidth,
  )
  return (
    <Button
      id={`terminal-agent-${session.id}`}
      height={layout.rowHeight}
      width="100%"
      onPress={() => onActivate(session.id)}
    >
      <box
        style={{
          width: "100%",
          height: layout.rowHeight,
          flexDirection: "row",
          backgroundColor,
          paddingRight: 1,
        }}
      >
        <text
          content={
            compact
              ? cursorRail
              : Array.from({ length: layout.rowHeight }, () => cursorRail).join("\n")
          }
          style={{ fg: COLORS.terminal, width: 1, flexShrink: 0 }}
        />
        {shortcut && (
          <TerminalShortcutText
            id={`terminal-agent-shortcut-${session.id}`}
            content={shortcut}
            shortcutColor={BRAND_COLOR}
            style={{ fg: BRAND_COLOR, width: shortcutWidth, flexShrink: 0 }}
          />
        )}
        <box style={{ height: layout.rowHeight, flexGrow: 1, minWidth: 0 }}>
          <box style={{ height: 1, flexDirection: "row", width: "100%" }}>
            <text
              content={`${status.marker} `}
              style={{ fg: status.color, bg: statusBackground, flexShrink: 0 }}
            />
            {compact && agent.taskTitle ? (
              <TerminalAgentTaskTitle
                id={`terminal-agent-primary-${session.id}`}
                title={agent.taskTitle}
                width={agentTaskTitleWidth(agent, compact, width, shortcutWidth)}
                frame={titleFrame}
                color={layout.primaryColor}
              />
            ) : (
              <text
                id={`terminal-agent-primary-${session.id}`}
                style={{ fg: layout.primaryColor, flexGrow: 1 }}
              >
                <span bg={compact ? "transparent" : statusBackground}>
                  {truncateDisplay(
                    layout.primary,
                    Math.max(2, width - layout.trailingWidth - 6 - shortcutWidth),
                  )}
                </span>
              </text>
            )}
            <text
              id={`terminal-agent-${layout.trailingId}-${session.id}`}
              style={{
                fg: layout.trailingColor,
                bg: compact ? statusBackground : "transparent",
                width: layout.trailingWidth,
                flexShrink: 0,
              }}
            >
              {compact ? (
                truncateDisplay(layout.trailing, layout.trailingWidth)
              ) : (
                <AgentProviderWordmark
                  providerId={isAgentProviderId(agent.profile) ? agent.profile : null}
                  label={truncateDisplay(layout.trailing, layout.trailingWidth)}
                  fallbackColor={layout.trailingColor}
                />
              )}
            </text>
          </box>
          {!compact && agent.taskTitle && (
            <TerminalAgentTaskTitle
              id={`terminal-agent-context-${session.id}`}
              title={agent.taskTitle}
              width={agentTaskTitleWidth(agent, compact, width, shortcutWidth)}
              frame={titleFrame}
              color={COLORS.focus}
              indent="  "
            />
          )}
          {layout.showActivity && (
            <box
              id={`terminal-agent-activity-${session.id}`}
              style={{
                height: 1,
                flexDirection: "row",
                justifyContent: "space-between",
                width: "100%",
                paddingLeft: 2,
              }}
            >
              {layout.activityIndicators.map((indicator) => (
                <text
                  key={indicator.key}
                  content={indicator.marker}
                  style={{
                    fg: activityIndicatorColor(indicator.active, indicator.bright, status.color),
                    flexShrink: 0,
                  }}
                />
              ))}
            </box>
          )}
        </box>
      </box>
    </Button>
  )
}

export function TerminalAgentList({
  compact = false,
  frame,
  titleFrame = 0,
  questionFrame = titleFrame,
  sessions,
  activeSessionId,
  cursorSessionId,
  width,
  height,
  shortcuts = new Map(),
  onActivate,
}: {
  compact?: boolean
  frame: number
  titleFrame?: number
  questionFrame?: number
  sessions: TerminalSession[]
  activeSessionId: string | null
  cursorSessionId?: string | null
  width: number
  height: number
  shortcuts?: ReadonlyMap<string, string>
  onActivate: (id: string) => void
}) {
  const agents = orderedRunningAgents(useAgentColors(sessions))
  const terminalAgents = agents.filter(
    (session) => !isLocalhostAgentSession(session) && !isRemoteAgentSession(session),
  )
  const localhostAgents = agents.filter(isLocalhostAgentSession)
  const remoteAgents = Map.groupBy(
    agents.filter(isRemoteAgentSession),
    (session) => session.agentLaunch?.remote?.profile.id ?? "remote",
  )
  const groups = [
    { id: "term", label: translateUi("Local • term"), sessions: terminalAgents },
    { id: "localhost", label: translateUi("Local • localhost"), sessions: localhostAgents },
    ...[...remoteAgents].map(([profileId, profileSessions]) => ({
      id: `remote-${profileId}`,
      label: `${translateUi("Remoto")} • ${profileSessions[0]?.agentLaunch?.remote?.profile.name ?? profileId}`,
      sessions: profileSessions,
    })),
  ].filter((group) => group.sessions.length > 0)
  const scrollRef = useRef<ScrollBoxRenderable | null>(null)
  const visibleCursor = agents.some((session) => session.id === cursorSessionId)
  useEffect(() => {
    if (visibleCursor) scrollRef.current?.scrollChildIntoView(`terminal-agent-${cursorSessionId}`)
  }, [cursorSessionId, visibleCursor])
  return (
    <box
      id="terminal-agent-list"
      style={{
        height,
        flexShrink: 0,
        border: compact ? [] : ["bottom"],
        borderColor: COLORS.border,
      }}
    >
      {(!compact || height > 1) && (
        <box
          style={{
            height: 1,
            flexDirection: "row",
            paddingLeft: 1,
            paddingRight: 1,
            flexShrink: 0,
          }}
        >
          <text
            content={truncateDisplay(translateUi("Agentes"), width - 6)}
            style={{ fg: COLORS.muted, flexGrow: 1 }}
          />
          <text
            id="terminal-agent-count"
            content={String(agents.length)}
            style={{ fg: COLORS.muted }}
          />
        </box>
      )}
      <scrollbox ref={scrollRef} scrollY style={{ flexGrow: 1, minHeight: 0, width: "100%" }}>
        {!agents.length && (
          <text
            content={` ${truncateDisplay(translateUi("Sem agentes ativos"), width - 3)}`}
            style={{ fg: COLORS.muted }}
          />
        )}
        {groups.map((group) => (
          <box key={group.id} style={{ width: "100%" }}>
            {!compact && (
              <box
                id={`terminal-agent-group-${group.id}`}
                style={{
                  height: 1,
                  flexDirection: "row",
                  paddingLeft: 2,
                  paddingRight: 1,
                  flexShrink: 0,
                }}
              >
                <text
                  content={truncateDisplay(group.label, width - 6)}
                  style={{ fg: COLORS.muted, flexGrow: 1 }}
                />
                <text
                  id={`terminal-agent-group-${group.id}-count`}
                  content={String(group.sessions.length)}
                  style={{ fg: COLORS.muted }}
                />
              </box>
            )}
            {group.sessions.map((session) => (
              <TerminalAgentRow
                key={session.id}
                compact={compact}
                frame={frame}
                titleFrame={titleFrame}
                questionFrame={questionFrame}
                session={session}
                selected={session.id === activeSessionId}
                cursor={session.id === cursorSessionId}
                shortcut={shortcuts.get(session.id)}
                width={width}
                onActivate={onActivate}
              />
            ))}
          </box>
        ))}
      </scrollbox>
    </box>
  )
}
