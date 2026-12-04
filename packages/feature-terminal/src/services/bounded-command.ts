export type BoundedCommandResult = { exitCode: number; stdout: string; stderr: string }

export const MISSING_COMMAND_RESULT: BoundedCommandResult = {
  exitCode: 127,
  stdout: "",
  stderr: "",
}

export async function readBoundedText(
  stream: ReadableStream<Uint8Array>,
  maximumBytes = 64 * 1024,
  signal?: AbortSignal,
) {
  const reader = stream.getReader()
  const cancel = () => void reader.cancel().catch(() => undefined)
  if (signal?.aborted) cancel()
  else signal?.addEventListener("abort", cancel, { once: true })
  const decoder = new TextDecoder()
  let remaining = maximumBytes
  let output = ""
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      if (remaining <= 0) continue
      const value = chunk.value.subarray(0, remaining)
      remaining -= value.byteLength
      output += decoder.decode(value, { stream: true })
    }
    return output + decoder.decode()
  } finally {
    signal?.removeEventListener("abort", cancel)
    reader.releaseLock()
  }
}

/** Runs a short-lived probe with bounded output; `spawnFailed` maps executables that cannot start. */
export async function runBoundedCommand(
  command: readonly string[],
  signal: AbortSignal,
  spawnFailed: () => BoundedCommandResult = () => MISSING_COMMAND_RESULT,
  options: { maximumStdoutBytes?: number } = {},
): Promise<BoundedCommandResult> {
  signal.throwIfAborted()
  let child: ReturnType<typeof Bun.spawn>
  try {
    child = Bun.spawn([...command], { stdin: "ignore", stdout: "pipe", stderr: "pipe" })
  } catch {
    return spawnFailed()
  }
  let killTimer: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    if (child.exitCode !== null) return
    child.kill()
    // A probe must not keep a search pending by ignoring graceful termination.
    killTimer = setTimeout(() => {
      if (child.exitCode === null) child.kill("SIGKILL")
    }, 250)
    killTimer.unref()
  }
  signal.addEventListener("abort", stop, { once: true })
  try {
    const [exitCode, stdout, stderr] = await Promise.all([
      child.exited,
      readBoundedText(
        child.stdout as ReadableStream<Uint8Array>,
        options.maximumStdoutBytes,
        signal,
      ),
      readBoundedText(child.stderr as ReadableStream<Uint8Array>, undefined, signal),
    ])
    signal.throwIfAborted()
    return { exitCode, stdout, stderr }
  } finally {
    signal.removeEventListener("abort", stop)
    if (child.exitCode === null) {
      if (!killTimer) stop()
      await child.exited
    }
    clearTimeout(killTimer)
  }
}
