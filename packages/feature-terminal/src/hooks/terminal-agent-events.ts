import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import type { AgentMessageHistoryEntry } from "../model/agent-message-history"
import { agentProvider } from "../model/agent-provider"
import type { AgentActivity, AgentState } from "../model/agent-state"
import { cleanAgentTaskTitle } from "../model/agent-task-title"
import type { AgentSessionIntegration, IntegratedAgentLaunch } from "../model/sessions"
import { createAgentSoundObserver } from "../services/agent-sound-observer"
import { createAgentSpeechObserver } from "../services/agent-speech"
import type { IntegratedTerminalEvents } from "../services/integrated-agent-terminal"
import { OpenCodeSessionProjection } from "../services/opencode-session-projection"
import type { TerminalLaunch } from "../services/terminal-launches"
import type { LaunchContext } from "./terminal-launch-context"
import type { TerminalAgentRecovery } from "./terminal-agent-recovery"

export function terminalAgentEvents(
  id: string,
  integration: IntegratedAgentLaunch,
  launch: TerminalLaunch,
  context: LaunchContext,
  recovery: TerminalAgentRecovery | null,
  preservingHistory = false,
): IntegratedTerminalEvents {
  const sounds = createAgentSoundObserver(launch.isCurrent)
  const speak = createAgentSpeechObserver(() => context.agentColor(id), launch.signal)
  let agentState: AgentState = "idle"
  let pendingInput = false
  let agentActivity: AgentActivity = "thinking"
  let agentTitle = cleanAgentTaskTitle(integration?.resumeTitle ?? "")
  let hydrationRevision = 0
  let agentTransport: AgentSessionIntegration["transport"] =
    integration?.providerId === "claude" && !integration.remote
      ? "screen"
      : (integration?.transport ?? "screen")
  const provider = agentProvider(integration?.providerId ?? "codex")
  const openCodeSessions = new OpenCodeSessionProjection(id, provider, integration?.resumeThreadId)
  let activeOpenCodeSessionId = integration.resumeThreadId
  const selectConversation = (sessionId: string) => {
    if (preservingHistory && sessionId !== integration.resumeThreadId) {
      preservingHistory = false
      context.clearAgentMessages(id)
    }
    recovery?.select(sessionId)
  }
  const updateHistory = (messages: readonly AgentMessageHistoryEntry[], replace: boolean) => {
    if (preservingHistory && messages.length === 0) return
    if (messages.length) preservingHistory = false
    context.updateAgentMessages(id, messages, replace)
  }
  const updateIntegratedAgent = () => {
    if (!launch.isCurrent()) return
    context.updateSession(id, {
      agent: {
        key: `${provider.id}-${agentTransport}:${id}`,
        label: provider.label,
        profile: provider.profile,
        state: agentState,
        pendingInput,
        activity: agentState === "working" ? agentActivity : null,
        ...(agentTitle ? { taskTitle: agentTitle } : {}),
      },
      agentIntegration: { providerId: provider.id, transport: agentTransport },
    })
  }
  if (integration?.providerId === "claude" && !integration.remote) updateIntegratedAgent()
  const publishOpenCodeSessions = () => {
    if (!launch.isCurrent()) return
    const { active, messages } = openCodeSessions.snapshot()
    if (active) updateHistory(messages, true)
    else if (!preservingHistory) context.clearAgentMessages(id)
    context.updateSession(id, {
      agent: active?.agent ?? {
        key: `${provider.id}-${agentTransport}:${id}`,
        label: provider.label,
        profile: provider.profile,
        state: "idle",
        activity: null,
      },
      agentIntegration: { providerId: provider.id, transport: agentTransport },
    })
  }
  const events = {
    onSpeech: speak,
    onTaskFailed: sounds.onTaskFailed,
    onConnectionState(connected: boolean) {
      if (launch.isCurrent()) recovery?.state.connection(connected, Date.now())
    },
    onActivity(activity: AgentActivity) {
      if (!launch.isCurrent()) return
      if (activity !== "thinking") recovery?.state.progress(Date.now())
      sounds.observe("working")
      agentActivity = activity
      agentState = "working"
      updateIntegratedAgent()
    },
    onState(state: AgentState) {
      if (!launch.isCurrent()) return
      if (state === "done" || state === "blocked") recovery?.state.progress(Date.now())
      sounds.observe(state)
      agentState = state
      if (state === "working") agentActivity = "thinking"
      updateIntegratedAgent()
    },
    onTitle(title: string) {
      agentTitle = cleanAgentTaskTitle(title)
      // While hooks are unavailable, the screen observer owns state and title.
      if (agentTransport !== "screen") updateIntegratedAgent()
    },
    onUserMessage(message: AgentMessageHistoryEntry) {
      if (!launch.isCurrent()) return
      context.updateAgentMessages(id, [message], false)
    },
    onUserMessageHistory(messages: readonly AgentMessageHistoryEntry[], replace: boolean) {
      if (!launch.isCurrent()) return
      updateHistory(messages, replace)
    },
    onError(message: string) {
      if (!launch.isCurrent()) return
      context.setNotice(`${provider.label}: ${translateUi(message)}`)
    },
  }
  return {
    codex: {
      ...events,
      onPendingInput(pending) {
        pendingInput = pending
        updateIntegratedAgent()
      },
      onHydrated(thread) {
        if (!launch.isCurrent()) return
        selectConversation(thread.threadId)
        sounds.reset(thread.state)
        agentState = thread.state
        updateIntegratedAgent()
        if (integration.remote) {
          hydrationRevision += 1
          context.updateSession(id, {
            remoteCodexHydration: { ...thread, revision: hydrationRevision },
            remoteAgentHydration: { ...thread, revision: hydrationRevision },
          })
        }
      },
    },
    claude: {
      ...events,
      onObserved() {
        if (agentTransport === "hooks") return
        agentTransport = "hooks"
        updateIntegratedAgent()
      },
      onBackground() {
        agentTransport = "background"
      },
      onHydrated(thread) {
        if (!launch.isCurrent()) return
        selectConversation(thread.threadId)
        if (!integration.remote) return
        hydrationRevision += 1
        context.updateSession(id, {
          remoteAgentHydration: { ...thread, revision: hydrationRevision },
        })
      },
    },
    openCode: {
      ...events,
      onSessionUpdated(hydration) {
        if (!launch.isCurrent()) return
        openCodeSessions.upsert(hydration)
        publishOpenCodeSessions()
      },
      onSessionRemoved(sessionId) {
        if (!launch.isCurrent()) return
        openCodeSessions.remove(sessionId)
        publishOpenCodeSessions()
      },
      onActiveSessionChanged(sessionId) {
        if (!launch.isCurrent()) return
        activeOpenCodeSessionId = sessionId
        selectConversation(sessionId)
        openCodeSessions.activate(sessionId)
        sounds.reset(openCodeSessions.snapshot().active?.agent.state ?? "idle")
        if (openCodeSessions.has(sessionId)) publishOpenCodeSessions()
      },
      onHydrated(hydration) {
        if (!launch.isCurrent()) return
        if (activeOpenCodeSessionId && activeOpenCodeSessionId !== hydration.session.id) return
        const projected = openCodeSessions.snapshot()
        if (projected.sessions.length > 0 && projected.active?.id !== hydration.session.id) return
        selectConversation(hydration.session.id)
        if (!integration.remote) return
        hydrationRevision += 1
        const latest = hydration.messages.at(-1)
        context.updateSession(id, {
          remoteAgentHydration: {
            revision: hydrationRevision,
            threadId: hydration.session.id,
            state: hydration.state,
            latestTurnStatus: latest?.status === "queued" ? "inProgress" : (latest?.status ?? null),
            waitingOnApproval: hydration.waitingOnApproval,
          },
        })
      },
    },
  }
}
