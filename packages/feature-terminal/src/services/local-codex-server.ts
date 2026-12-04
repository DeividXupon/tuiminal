import {
  forceKillOwnedProcessTree,
  OWNED_PROCESS_STOP_DEADLINE_MS,
  OWNED_PROCESS_STOP_GRACE_MS,
  processStopDeadlineError,
  signalOwnedProcessGroup,
} from "@xupon/tuiminal-core/process/owned-process"
import { resolveCodexExecutable } from "./codex-executable"

function groupExists(pid: number) {
  if (process.platform === "win32") return false
  try {
    process.kill(-pid, 0)
    return true
  } catch {
    return false
  }
}

/** Own the server's process group, including a CLI launcher and its native child. */
export function startLocalCodexServer(url: string, cwd?: string) {
  const server = Bun.spawn([resolveCodexExecutable(), "app-server", "--listen", url], {
    ...(cwd ? { cwd } : {}),
    detached: process.platform !== "win32",
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
  })
  let exited = false
  let stopping: Promise<void> | null = null
  const kill = (signal: "SIGTERM" | "SIGKILL") => {
    if (!exited) server.kill(signal)
  }
  const retire = async () => {
    if (exited && !groupExists(server.pid)) return
    let graceTimer: ReturnType<typeof setTimeout> | undefined
    let deadlineTimer: ReturnType<typeof setTimeout> | undefined
    const grace = new Promise<void>((resolve) => {
      graceTimer = setTimeout(resolve, OWNED_PROCESS_STOP_GRACE_MS)
    })
    const deadline = new Promise<never>((_, reject) => {
      deadlineTimer = setTimeout(
        () => reject(processStopDeadlineError("Codex app-server", server.pid)),
        OWNED_PROCESS_STOP_DEADLINE_MS,
      )
    })
    try {
      signalOwnedProcessGroup(server.pid, "SIGTERM", () => kill("SIGTERM"))
      await Promise.race([server.exited, grace, deadline])
      // A launcher can exit before its native child. Keep the group owned through escalation.
      if (!exited || groupExists(server.pid)) {
        await Promise.race([grace, deadline])
        forceKillOwnedProcessTree(server.pid, () => kill("SIGKILL"))
      }
      await Promise.race([server.exited, deadline])
    } finally {
      clearTimeout(graceTimer)
      clearTimeout(deadlineTimer)
    }
  }
  const stop = () => {
    stopping ??= retire().catch((error) => {
      stopping = null
      throw error
    })
    return stopping
  }
  void server.exited.then(() => {
    exited = true
    // Retire launcher children immediately, before a departed group's PID could be reused.
    if (!stopping) void stop().catch(() => undefined)
  })
  return {
    get exitCode() {
      return exited ? (server.exitCode ?? 0) : null
    },
    stop,
  }
}
