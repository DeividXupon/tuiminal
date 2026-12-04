import {
  AGENT_RESUME_PAGE_SIZE,
  AGENT_RESUME_SOURCE_LIMIT,
  type AgentResumePage,
} from "../model/agent-resume-thread"
import {
  type ClaudeResumeThread,
  claudeResumeThreadsSnapshot,
  mergeClaudeResumeThreads,
} from "../model/claude-resume-threads"
import { runBoundedCommand } from "./bounded-command"
import { claudeBackgroundResumeThread } from "./claude-background"
import { parseClaudeBackgroundSessions } from "./claude-background-session"
import { resolveClaudeExecutable } from "./claude-executable"
import { loadClaudeResumeThreads } from "./claude-resume-store"

const LOCAL_ROSTER_TIMEOUT_MS = 3_000
// 120 summaries can exceed the small default used for version/compatibility probes.
const LOCAL_ROSTER_MAX_BYTES = 1024 * 1024

function mergeLocalThreads(threads: readonly ClaudeResumeThread[]) {
  mergeClaudeResumeThreads(threads.filter((thread) => !thread.remoteProfileId))
  return claudeResumeThreadsSnapshot().filter((thread) => !thread.remoteProfileId)
}

/** Queries the official local roster, retaining foreground sessions known to Tuiminal. */
export async function loadLocalClaudeResumeThreadsPage(
  signal: AbortSignal,
  limit = AGENT_RESUME_PAGE_SIZE,
): Promise<AgentResumePage<ClaudeResumeThread>> {
  signal.throwIfAborted()
  // Publish the cheap local index before waiting for optional background discovery.
  mergeLocalThreads([...claudeResumeThreadsSnapshot(), ...loadClaudeResumeThreads()])
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(LOCAL_ROSTER_TIMEOUT_MS)])
  const result = await runBoundedCommand(
    [resolveClaudeExecutable(), "agents", "--json", "--all"],
    deadline,
    undefined,
    { maximumStdoutBytes: LOCAL_ROSTER_MAX_BYTES },
  )
  deadline.throwIfAborted()
  if (result.exitCode !== 0 || !Array.isArray(JSON.parse(result.stdout)))
    throw new Error("Não foi possível consultar as sessões do Claude Code.")
  const sessions = parseClaudeBackgroundSessions(result.stdout).map((session) =>
    claudeBackgroundResumeThread(session),
  )
  const threads = mergeLocalThreads([...sessions, ...claudeResumeThreadsSnapshot()])
  const maximum = Math.max(0, Math.min(AGENT_RESUME_SOURCE_LIMIT, limit))
  return { threads: threads.slice(0, maximum), nextCursor: null, hasMore: threads.length > maximum }
}
