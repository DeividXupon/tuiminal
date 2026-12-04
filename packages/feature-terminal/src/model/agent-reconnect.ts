import type { AgentProviderId } from "./agent-provider"

export const AGENT_RECONNECT_DELAY_MS = 3 * 60 * 1_000

/** Match live provider controls, never generic mentions of errors or elapsed silence. */
export function agentConnectionFailure(provider: AgentProviderId, screen: string) {
  const lines = screen
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-16)
  const patterns: Partial<Record<AgentProviderId, RegExp>> = {
    codex:
      /^(?:[•●·] Reconnect(?:ing(?:\.{0,3}|…) \d+\/\d+| failed [—–-] check the endpoint, then relaunch)|■ Automatic reconnect (?:could not restore this session\.|timed out while connecting to the server\.))/u,
    claude:
      /^(?:[⏺●] )?(?:API Error: (?:Connection error\.|Unable to connect to API)|Unable to connect to API service|Retrying connection(?:\.{3}|…))/u,
    opencode:
      /^(?:[●•] )?(?:Reconnecting(?:\.{3}|…)|Connection lost(?:\.| — reconnecting)|Unable to connect to server)$/u,
  }
  // The editor can contain a pasted error report. Only inspect controls before it,
  // close enough to the current prompt to exclude older transcript failures.
  const prompt = lines.findLastIndex((line) => /^[›❯](?:\s|$)/u.test(line))
  const controls = prompt < 0 ? lines : lines.slice(Math.max(0, prompt - 3), prompt)
  return controls.find((line) => patterns[provider]?.test(line)) ?? null
}

/** One recovery per launch. A successful replacement owns a new watchdog. */
export class AgentReconnectState {
  private transportLost = false
  private screenFailure: string | null = null
  private suppressedFailure: string | null = null
  private disconnectedAt: number | null = null
  private attempted = false
  sessionId: string | undefined

  constructor(sessionId?: string) {
    this.sessionId = sessionId
  }

  get disconnected() {
    return this.disconnectedAt !== null
  }

  connection(connected: boolean, now: number) {
    this.transportLost = !connected
    this.update(now)
  }

  screen(failure: string | null, now: number) {
    if (failure !== this.suppressedFailure) this.suppressedFailure = null
    this.screenFailure = failure === this.suppressedFailure ? null : failure
    this.update(now)
  }

  progress(now: number) {
    this.suppressedFailure = this.screenFailure
    this.screenFailure = null
    this.update(now)
  }

  private update(now: number) {
    if (this.transportLost || this.screenFailure) this.disconnectedAt ??= now
    else this.disconnectedAt = null
  }

  takeRecovery(now: number) {
    if (
      this.attempted ||
      !this.sessionId ||
      this.disconnectedAt === null ||
      now - this.disconnectedAt < AGENT_RECONNECT_DELAY_MS
    )
      return false
    this.attempted = true
    return true
  }
}
