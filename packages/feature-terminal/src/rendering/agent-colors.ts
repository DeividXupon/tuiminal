import { EXTERNAL_FOLDER, type TerminalSession } from "../model/sessions"
import { AGENT_COLORS } from "../model/agent-colors"
export { AGENT_COLORS } from "../model/agent-colors"

/** Keep the assigned text color and choose the background with greater contrast. */
export function agentStatusBackground(color: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(color.slice(offset, offset + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  const contrastOnBlack = (luminance + 0.05) / 0.05
  const contrastOnWhite = 1.05 / (luminance + 0.05)
  return contrastOnBlack >= contrastOnWhite ? "#000000" : "#FFFFFF"
}

/** Reserve colors until the session closes, even during idle or reconnection. */
export function assignAgentColors(
  sessions: readonly Pick<TerminalSession, "id" | "agent" | "agentColor" | "folderId">[],
  previous: ReadonlyMap<string, string>,
) {
  const colors = new Map<string, string>()
  for (const session of sessions) {
    const color = session.agentColor ?? previous.get(session.id)
    if (color) colors.set(session.id, color)
  }
  const usage = new Map<string, number>()
  for (const color of colors.values()) usage.set(color, (usage.get(color) ?? 0) + 1)
  for (const session of sessions) {
    if (!session.agent || session.folderId === EXTERNAL_FOLDER || colors.has(session.id)) continue
    // Beyond twenty agents, reuse the least occupied color without recoloring survivors.
    const color = AGENT_COLORS.reduce((selected, candidate) =>
      (usage.get(candidate) ?? 0) < (usage.get(selected) ?? 0) ? candidate : selected,
    )
    colors.set(session.id, color)
    usage.set(color, (usage.get(color) ?? 0) + 1)
  }
  return colors
}

/** Store assignments before publishing events so speech and the sidebar share identity. */
export function colorAgentSessions(sessions: TerminalSession[]) {
  const colors = assignAgentColors(sessions, new Map())
  return sessions.map((session) => {
    const agentColor = colors.get(session.id)
    return agentColor && agentColor !== session.agentColor ? { ...session, agentColor } : session
  })
}
