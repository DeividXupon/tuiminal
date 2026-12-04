import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { useRef } from "react"
import { agentHasPendingInput } from "../model/agent-state"
import type { TerminalSession } from "../model/sessions"
import { agentQuestionBackground, agentQuestionPulse } from "../rendering/agent-question-pulse"

/** Shared clock uses 100 ms units with fractional frames for smooth question fades. */
export function useAgentQuestionBackground(
  session: Pick<TerminalSession, "agent" | "agentColor">,
  frame: number,
  highlighted: boolean,
) {
  const start = useRef<{ key: string; frame: number } | null>(null)
  const agent = session.agent
  if (!agent || !agentHasPendingInput(agent)) start.current = null
  else if (start.current?.key !== agent.key || frame < start.current.frame)
    start.current = { key: agent.key, frame }

  const background = highlighted ? COLORS.panelRaised : "transparent"
  if (!start.current) return background
  const strength = agentQuestionPulse((frame - start.current.frame) * 100)
  if (!strength) return background
  return agentQuestionBackground(
    session.agentColor ?? COLORS.warning,
    highlighted ? COLORS.panelRaised : COLORS.canvas,
    strength,
  )
}
