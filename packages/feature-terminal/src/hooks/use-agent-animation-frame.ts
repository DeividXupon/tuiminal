import { useEffect, useState } from "react"
import { agentHasPendingInput } from "../model/agent-state"
import type { TerminalSession } from "../model/sessions"

/** One sidebar clock: 100 ms for normal activity, 25 ms while a question needs a smooth fade. */
export function useAgentAnimationFrame(sessions: readonly TerminalSession[], active: boolean) {
  const [frame, setFrame] = useState(0)
  const interval = sessions.some(
    (session) => session.status === "running" && agentHasPendingInput(session.agent),
  )
    ? 25
    : 100
  useEffect(() => {
    if (!active || process.env.TUIMINAL_TEST_STATIC_LOADERS === "1") return
    const timer = setInterval(() => setFrame((current) => current + interval / 100), interval)
    return () => clearInterval(timer)
  }, [active, interval])
  return frame
}
