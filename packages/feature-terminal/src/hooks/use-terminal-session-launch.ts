import { terminalAgentEvents } from "./terminal-agent-events"
import { createTerminalAgentRecovery } from "./terminal-agent-recovery"
import type { LaunchContext, TerminalSize } from "./terminal-launch-context"
import { basename } from "node:path"
import type { EmbeddedTerminalRenderable } from "@opentui/core"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import { useCallback, useRef } from "react"
import { type TermAgentsCommand, integratedAgentLaunch } from "../model/sessions"
import { terminalExitMessage } from "../rendering/presentation"
import { AgentMonitor } from "../services/agent-monitor"
import { startIntegratedAgentTerminal } from "../services/integrated-agent-terminal"
import { RemoteCodexCompatibilityError } from "../services/remote-codex-handshake"
import {
  TERM_AGENTS_WORKING_DIRECTORY,
  type TermAgentsExit,
  type TermAgentsProcessHandle,
} from "../services/terminal"
import { startWorkspaceTerminal } from "../services/terminal-backend"
import type { TerminalLaunch, TerminalLaunches } from "../services/terminal-launches"
import { stopTerminalBeforeRestart, TerminalRetirementError } from "../services/terminal-lifecycle"
import { TmuxPaneClosedError } from "../services/tmux-mirror"
import { notifyTerminalExit, useTerminalNotifications } from "./use-terminal-notifications"

type ActiveLaunch = { handle: TermAgentsProcessHandle | null; ended: boolean; agentExited: boolean }

function currentLaunch(
  id: string,
  terminal: EmbeddedTerminalRenderable,
  launch: TerminalLaunch,
  context: LaunchContext,
) {
  return launch.isCurrent() && context.terminals.current.get(id) === terminal
}

function terminalSize(id: string, context: LaunchContext) {
  const size = context.sizes.current.get(id)
  return {
    columns: size?.columns ?? Math.max(40, context.dimensions.current.width - 28),
    rows: size?.rows ?? Math.max(10, context.dimensions.current.height - 1),
  }
}

function beginAgentOutput(id: string, size: TerminalSize, context: LaunchContext) {
  context.outputs.current.get(id)?.dispose()
  const output = new AgentMonitor(size.columns, size.rows)
  context.outputs.current.set(id, output)
  const command = context.commands.current.get(id)
  context.updateSession(id, {
    ...(command && integratedAgentLaunch(command) ? {} : { agent: null }),
    busy: false,
    status: "starting",
    startError: "",
    remoteCodexCompatibility: undefined,
    remoteCodexHydration: undefined,
    remoteAgentHydration: undefined,
    pid: null,
    exitCode: null,
    startedAt: Date.now(),
  })
  return output
}

function finishTerminalExit(
  id: string,
  command: TermAgentsCommand,
  result: TermAgentsExit,
  launch: TerminalLaunch,
  active: ActiveLaunch,
  output: AgentMonitor,
  context: LaunchContext,
) {
  active.ended = true
  active.agentExited =
    launch.isCurrent() &&
    !result.stopped &&
    result.code === 0 &&
    result.signal === null &&
    Boolean(integratedAgentLaunch(command))
  if (
    context.handles.current.get(id) === active.handle &&
    (active.agentExited || !(active.handle?.retainCloseAfterExit && active.handle.close))
  )
    context.handles.current.delete(id)
  if (!launch.isCurrent()) return
  output.dispose()
  context.outputs.current.delete(id)
  if (result.tmuxPaneClosed) {
    context.closeFinishedSession(id, "tmux-pane-closed")
    return
  }
  if (active.agentExited) {
    context.closeFinishedSession(id, "agent-exited")
    return
  }
  if (command.kind === "shell" && !result.stopped) {
    if (!command.tmux) notifyTerminalExit(context.notify, command.label, result)
    context.closeFinishedSession(id)
    return
  }
  const message = terminalExitMessage(command, result)
  context.terminals.current.get(id)?.write(message.text)
  context.updateSession(id, {
    agent: null,
    busy: false,
    status: message.failed ? "failed" : "exited",
    pid: null,
    exitCode: result.code,
  })
  if (!command.tmux) notifyTerminalExit(context.notify, command.label, result)
}

async function acceptStartedTerminal(
  id: string,
  command: TermAgentsCommand,
  handle: TermAgentsProcessHandle,
  active: ActiveLaunch,
  isCurrent: () => boolean,
  context: LaunchContext,
  refocus: boolean,
) {
  // A natural agent exit already retired the attachment. Cancelling the startup
  // handle here could also stop a provider's persistent remote session.
  if (active.agentExited) return
  if (!isCurrent()) {
    await (handle.cancelLaunch?.() ?? handle.close?.() ?? handle.stop())
    return
  }
  if (active.ended) {
    if (handle.retainCloseAfterExit && handle.close) context.handles.current.set(id, handle)
    return
  }
  context.handles.current.set(id, handle)
  const latestSize = context.sizes.current.get(id)
  if (latestSize) handle.resize(latestSize.columns, latestSize.rows)
  const tmux = handle.tmux ?? command.tmux
  context.updateSession(id, {
    busy: false,
    status: "running",
    reconnecting: false,
    pid: handle.pid,
    backend: handle.backend ?? "native",
    ...(tmux ? { tmux } : {}),
  })
  if (!command.autoMirror) {
    context.setNotice(
      command.tmux
        ? "Espelho conectado."
        : `${command.label} iniciado em ${basename(TERM_AGENTS_WORKING_DIRECTORY)}.`,
    )
  }
  if (refocus && !command.autoMirror && context.activeSession.current === id)
    context.focusTerminal(id)
}

function failTerminalStart(
  id: string,
  error: unknown,
  launch: TerminalLaunch,
  isCurrent: () => boolean,
  terminal: EmbeddedTerminalRenderable,
  output: AgentMonitor,
  context: LaunchContext,
) {
  if (error instanceof TerminalRetirementError) context.handles.current.set(id, error.handle)
  output.dispose()
  if (context.outputs.current.get(id) === output) context.outputs.current.delete(id)
  if (!isCurrent() || launch.signal.aborted) return
  if (error instanceof TmuxPaneClosedError) {
    context.closeFinishedSession(id, "tmux-pane-closed")
    return
  }
  const message = error instanceof Error ? error.message : "Não foi possível iniciar a sessão."
  terminal.write(`\u001b[38;2;255;107;107m× ${translateUi(message)}\u001b[0m\r\n`)
  context.updateSession(id, {
    status: "failed",
    reconnecting: false,
    pid: null,
    exitCode: 1,
    startError: message,
    ...(error instanceof RemoteCodexCompatibilityError
      ? { remoteCodexCompatibility: error.report }
      : {}),
  })
  context.setNotice(`${translateUi("Erro")}: ${translateUi(message)}`)
}

async function launchTerminal(
  id: string,
  clear: boolean | "reconnect",
  launch: TerminalLaunch,
  context: LaunchContext,
) {
  const command = context.commands.current.get(id)
  const terminal = context.terminals.current.get(id)
  if (!command || !terminal) return
  const integration = integratedAgentLaunch(command)
  const isCurrent = () => currentLaunch(id, terminal, launch, context)
  const stopped = await stopTerminalBeforeRestart({
    handle: context.handles.current.get(id),
    close: clear === true,
    write: (data) => isCurrent() && terminal.write(data),
    onError: (message) => isCurrent() && context.setNotice(message),
  })
  if (!stopped || !isCurrent()) {
    if (!stopped && isCurrent())
      context.updateSession(id, { status: "failed", reconnecting: false })
    return
  }
  context.handles.current.delete(id)
  if (clear) terminal.write("\u001bc")
  const size = terminalSize(id, context)
  const output = beginAgentOutput(id, size, context)
  if (integration && clear === true) context.clearAgentMessages(id)
  const recovery =
    integration && !command.tmux && !command.external
      ? createTerminalAgentRecovery(id, integration, launch, output, context)
      : null
  const active: ActiveLaunch = { handle: null, ended: false, agentExited: false }
  const options = {
    cwd: integration?.remote
      ? TERM_AGENTS_WORKING_DIRECTORY
      : (command.workingDirectory ?? TERM_AGENTS_WORKING_DIRECTORY),
    ...(integration?.resumeThreadId ? { resumeThreadId: integration.resumeThreadId } : {}),
    ...(integration?.remote ? { remote: integration.remote } : {}),
    ...size,
    onData(data: Uint8Array) {
      if (!launch.isCurrent()) return
      output.write(data)
      context.terminals.current.get(id)?.write(data)
    },
    onExit: (result: TermAgentsExit) => {
      recovery?.exited(result.stopped || result.code === 0)
      finishTerminalExit(id, command, result, launch, active, output, context)
    },
  }
  try {
    active.handle = integration
      ? await startIntegratedAgentTerminal(
          integration,
          options,
          terminalAgentEvents(id, integration, launch, context, recovery, clear === "reconnect"),
          launch.signal,
        )
      : await startWorkspaceTerminal(command, options, launch.signal)
    await acceptStartedTerminal(
      id,
      command,
      active.handle,
      active,
      isCurrent,
      context,
      clear !== "reconnect",
    )
  } catch (error) {
    recovery?.dispose()
    failTerminalStart(id, error, launch, isCurrent, terminal, output, context)
  }
}

export function useTerminalSessionLaunch(notice: string, context: Omit<LaunchContext, "notify">) {
  const notify = useTerminalNotifications(notice)
  const contextRef = useRef<LaunchContext>({ ...context, notify })
  contextRef.current = { ...context, notify }
  return useCallback(
    (id: string, clear: boolean | "reconnect" = false) =>
      contextRef.current.launches.current.run(id, (launch) =>
        launchTerminal(id, clear, launch, contextRef.current),
      ),
    [],
  )
}
