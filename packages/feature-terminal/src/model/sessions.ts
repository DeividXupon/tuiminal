import {
  type AgentProviderCapability,
  type AgentProviderId,
  agentProviderHasCapability,
} from "./agent-provider"
import type { AgentStatus } from "./agent-state"
import type {
  RemoteCodexCompatibilityReport,
  RemoteCodexHydration,
  RemoteCodexUpdateGuide,
} from "./remote-codex"
import type { TmuxPaneTarget, TmuxTerminalKind } from "./tmux"

export type RemoteServerProfile = {
  id: string
  name: string
  host: string
}

export type RemoteServerSetupRequest = {
  id: number
  profile: RemoteServerProfile
}

export type RemoteCodexTarget = {
  profile: RemoteServerProfile
  workingDirectory: string
}

export type IntegratedAgentLaunch =
  | {
      providerId: "codex" | "opencode"
      transport: "app-server"
      resumeThreadId?: string
      resumeTitle?: string
      remote?: RemoteCodexTarget
    }
  | {
      providerId: "claude"
      transport: "hooks"
      resumeThreadId?: string
      resumeTitle?: string
      remote?: RemoteCodexTarget
    }

export type AgentSessionIntegration = {
  providerId: AgentProviderId
  transport: "app-server" | "hooks" | "background" | "screen"
}

export type TermAgentsKind = TmuxTerminalKind
export type TermAgentsCommand = {
  kind: TermAgentsKind
  label: string
  shortLabel: string
  displayCommand: string
  command: string[]
  accent: string
  /** Display context for the sidebar; never used to reconstruct a command. */
  workingDirectory?: string
  /** Present for a mirror of an existing tmux pane. */
  tmux?: TmuxPaneTarget
  /** Discovered mirrors are added without moving focus or reopening closed panes. */
  autoMirror?: boolean
  /** Read-only reference to a native terminal owned by another application. */
  external?: { terminalId: string }
  /** First-party agent launch metadata; provider-specific protocols stay behind adapters. */
  agentLaunch?: IntegratedAgentLaunch
  /** Interactive SSH shell paired with the read-only server setup guide. */
  remoteSetup?: { profile: RemoteServerProfile }
  /** Manual local/remote terminals opened by an integrated-agent compatibility guide. */
  remoteCodexUpdate?: RemoteCodexUpdateGuide
}
export type TerminalSession = TermAgentsCommand & {
  id: string
  sectionId: string
  folderId: string
  row: 0 | 1
  column: 0 | 1
  title: string
  /** Manual names survive process changes and explicit restarts. */
  titleMode?: "automatic" | "manual"
  startError?: string
  /** Automatic recovery keeps this pane mounted while the same conversation reopens. */
  reconnecting?: boolean
  status: "starting" | "running" | "exited" | "failed"
  /** A foreground tool is running instead of the interactive shell waiting for input. */
  busy?: boolean
  pid: number | null
  exitCode: number | null
  startedAt: number
  agent: AgentStatus | null
  /** Stable color for agent status and metadata gaps, reserved until the session closes. */
  agentColor?: string
  /** Provider and transport currently responsible for the session's agent state. */
  agentIntegration?: AgentSessionIntegration
  /** Structured update failure used by the compatibility flow. */
  remoteCodexCompatibility?: RemoteCodexCompatibilityReport | undefined
  /** Latest authoritative state returned while resuming a remote thread. */
  remoteCodexHydration?: RemoteCodexHydration | undefined
  /** Latest authoritative state returned by any integrated remote agent. */
  remoteAgentHydration?: RemoteCodexHydration | undefined
  backend?: "native" | "tmux" | "external"
}
export type TerminalFolder = { id: string; name: string }
export type TerminalPlacement = Pick<TerminalSession, "sectionId" | "folderId" | "row" | "column">
export const MAX_TERMINALS_PER_SECTION = 2
export const DEFAULT_FOLDER = "terminal"
export const DEFAULT_FOLDER_NAME = "Tuiminais"
export const EXTERNAL_FOLDER = "others"
export const EXTERNAL_FOLDER_NAME = "Outros"
const terminalNameGraphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" })

export function isRunningAgent(session: TerminalSession) {
  return session.status === "running" && session.agent !== null
}

export function integratedAgentProvider(session: TerminalSession) {
  return session.agentIntegration && session.agentIntegration.transport !== "screen"
    ? session.agentIntegration.providerId
    : null
}

export function agentSessionHasCapability(
  session: TerminalSession | null | undefined,
  capability: AgentProviderCapability,
) {
  const providerId = session ? integratedAgentProvider(session) : null
  // Official background supervisors publish turn state, never per-tool activity.
  if (capability === "structured-activity" && session?.agentIntegration?.transport === "background")
    return false
  return providerId ? agentProviderHasCapability(providerId, capability) : false
}

export function codexAgentLaunch(command: TermAgentsCommand) {
  return command.agentLaunch?.providerId === "codex" ? command.agentLaunch : undefined
}

export function integratedAgentLaunch(command: TermAgentsCommand) {
  return command.agentLaunch
}

/** Integrated agents use a structured transport owned on this machine's localhost. */
export function isLocalhostAgentSession(session: TerminalSession) {
  return integratedAgentProvider(session) !== null && !session.agentLaunch?.remote
}

export function isRemoteAgentSession(session: TerminalSession) {
  return integratedAgentProvider(session) !== null && Boolean(session.agentLaunch?.remote)
}

export function orderedRunningAgents(sessions: readonly TerminalSession[]) {
  const agents = sessions.filter(isRunningAgent)
  return [
    ...agents.filter(
      (session) => !isLocalhostAgentSession(session) && !isRemoteAgentSession(session),
    ),
    ...agents.filter(isLocalhostAgentSession),
    ...agents.filter(isRemoteAgentSession),
  ]
}

export function normalizeSectionLayout(sessions: TerminalSession[], sectionId: string) {
  const remaining = sessions.filter((session) => session.sectionId === sectionId)
  if (remaining.length !== 1) return sessions
  return sessions.map((session) =>
    session.id === remaining[0]?.id ? { ...session, row: 0 as const, column: 0 as const } : session,
  )
}

export function terminalSections(sessions: readonly TerminalSession[]) {
  const sections = new Map<string, TerminalSession[]>()
  for (const session of sessions) {
    const section = sections.get(session.sectionId) ?? []
    section.push(session)
    sections.set(session.sectionId, section)
  }
  return [...sections].map(([id, panes]) => ({
    id,
    panes,
    folderId: panes[0]!.folderId,
  }))
}

export function numberedTerminalSections(sessions: readonly TerminalSession[]) {
  return terminalSections(sessions.filter((session) => !isRunningAgent(session)))
}

export function sidebarTerminalSessions(sessions: readonly TerminalSession[]) {
  return sessions.filter((session) => session.folderId !== EXTERNAL_FOLDER)
}

/**
 * Rows reachable through the Master Key, in exactly the order the sidebar paints
 * them. Collapsed folders do not expose their terminal rows, while running agents
 * remain visible in their dedicated terminal-then-localhost list.
 */
export function visibleTerminalShortcutTargets(
  allSessions: readonly TerminalSession[],
  folders: readonly TerminalFolder[],
  collapsedFolderIds: readonly string[],
) {
  const sessions = sidebarTerminalSessions(allSessions)
  const collapsedFolders = new Set(collapsedFolderIds)
  const sections = numberedTerminalSections(sessions)
  return [
    ...orderedRunningAgents(sessions),
    ...folders.flatMap((folder) =>
      collapsedFolders.has(folder.id)
        ? []
        : sections
            .filter((section) => section.folderId === folder.id)
            .flatMap((section) => section.panes),
    ),
  ]
}

export function masterKeyShortcutLabel(index: number) {
  return index < 9 ? `[${index + 1}]` : null
}

export function cleanTerminalName(value: string) {
  const clean = value.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "").trim()
  let name = ""
  let count = 0
  for (const { segment } of terminalNameGraphemes.segment(clean)) {
    if (count++ === 80) break
    name += segment
  }
  return name
}
