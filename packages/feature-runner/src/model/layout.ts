import type { RunnerNodeStatus } from "./plan"
import type { RunnerVisualStatus } from "./status"
import type { RunnerListMode } from "./workspace"

export const RUNNER_LIST_MODES: readonly RunnerListMode[] = ["commands", "active", "flows"]

export function nextRunnerCategory(current: RunnerListMode, direction: number) {
  return RUNNER_LIST_MODES[
    (RUNNER_LIST_MODES.indexOf(current) + direction + RUNNER_LIST_MODES.length) %
      RUNNER_LIST_MODES.length
  ]!
}

export function runnerFlowVisualStatus(
  states: readonly [string, RunnerNodeStatus][],
): RunnerVisualStatus {
  const values = states.map(([, state]) => state)
  if (values.some((state) => state === "failed" || state === "blocked")) return "failed"
  if (values.some((state) => ["pending", "starting", "started", "healthy"].includes(state)))
    return "running"
  if (values.includes("stopped")) return "stopped"
  return values.length ? "success" : "idle"
}

/** Keep every card reachable; extra rows scroll instead of squeezing logs to zero. */
export function runnerGridLayout(width: number, height: number, count: number, gap = 1) {
  const columns = width >= 80 && count > 1 ? 2 : 1
  const rows = Math.max(1, Math.ceil(count / columns))
  return {
    columns,
    rows,
    cardWidth: Math.max(1, Math.floor((width - gap * (columns - 1)) / columns)),
    cardHeight: Math.max(8, Math.floor((height - gap * (rows - 1)) / rows)),
  }
}
