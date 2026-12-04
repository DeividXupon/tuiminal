import { useMemo, useRef } from "react"
import type { TerminalSession } from "../model/sessions"
import { assignAgentColors } from "../rendering/agent-colors"

const NO_SESSIONS: readonly TerminalSession[] = []

export function useAgentColors(
  sessions: readonly TerminalSession[],
  additionalSessions: readonly TerminalSession[] = NO_SESSIONS,
) {
  const assignments = useRef<ReadonlyMap<string, string>>(new Map())
  return useMemo(() => {
    const allSessions = [...sessions, ...additionalSessions]
    const colors = assignAgentColors(allSessions, assignments.current)
    assignments.current = colors
    return allSessions.map((session) => {
      const agentColor = colors.get(session.id)
      return agentColor && agentColor !== session.agentColor ? { ...session, agentColor } : session
    })
  }, [additionalSessions, sessions])
}
