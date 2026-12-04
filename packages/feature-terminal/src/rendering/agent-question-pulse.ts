const FAST_DURATION_MS = 600
const FAST_CYCLE_MS = 200
const SLOW_CYCLE_MS = 1200
const QUESTION_TINT = 0.08

/** Continuous fade from dim to bright and back, with three fast cycles then slow cycles. */
export function agentQuestionPulse(elapsedMs: number) {
  const elapsed = Math.max(0, elapsedMs)
  const fast = elapsed < FAST_DURATION_MS
  const cycle = fast ? FAST_CYCLE_MS : SLOW_CYCLE_MS
  const phase = fast ? elapsed : elapsed - FAST_DURATION_MS
  return (1 + Math.cos(((phase % cycle) / cycle) * Math.PI * 2)) / 2
}

export function agentQuestionBackground(color: string, background: string, strength = 1) {
  const amount = QUESTION_TINT * Math.max(0, Math.min(1, strength))
  const channels = [1, 3, 5].map((offset) => {
    const base = Number.parseInt(background.slice(offset, offset + 2), 16)
    const tint = Number.parseInt(color.slice(offset, offset + 2), 16)
    return Math.round(base + (tint - base) * amount)
      .toString(16)
      .padStart(2, "0")
  })
  return `#${channels.join("")}`
}
