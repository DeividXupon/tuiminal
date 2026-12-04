import { AgentReconnectState, agentConnectionFailure } from "../model/agent-reconnect"
import type { IntegratedAgentLaunch } from "../model/sessions"
import type { AgentMonitor } from "../services/agent-monitor"
import type { TerminalLaunch } from "../services/terminal-launches"
import type { LaunchContext } from "./terminal-launch-context"

export function createTerminalAgentRecovery(
  id: string,
  integration: IntegratedAgentLaunch,
  launch: TerminalLaunch,
  output: AgentMonitor,
  context: LaunchContext,
) {
  const state = new AgentReconnectState(integration.resumeThreadId)
  let revision = -1
  let ended = false
  let disposed = false
  const poll = () => {
    if (disposed || !launch.isCurrent()) return
    if (!ended && revision !== output.revision) {
      revision = output.revision
      state.screen(agentConnectionFailure(integration.providerId, output.screen()), Date.now())
    }
    const sessionId = state.sessionId
    if (!sessionId || !state.takeRecovery(Date.now())) return
    const command = context.commands.current.get(id)
    if (!command?.agentLaunch || command.tmux || command.external) return
    const agentLaunch = { ...command.agentLaunch, resumeThreadId: sessionId }
    context.commands.current.set(id, { ...command, agentLaunch })
    context.updateSession(id, { agentLaunch, reconnecting: true, status: "starting" })
    context.restartAgent(id)
  }
  const timer = setInterval(poll, 1_000)
  const dispose = () => {
    disposed = true
    clearInterval(timer)
    launch.signal.removeEventListener("abort", dispose)
  }
  launch.signal.addEventListener("abort", dispose, { once: true })
  return {
    state,
    dispose,
    exited(stopped: boolean) {
      if (stopped) {
        dispose()
        return
      }
      poll()
      ended = true
      if (!state.disconnected || !state.sessionId) dispose()
    },
    select(sessionId: string) {
      if (launch.isCurrent()) state.sessionId = sessionId
    },
  }
}

export type TerminalAgentRecovery = ReturnType<typeof createTerminalAgentRecovery>
