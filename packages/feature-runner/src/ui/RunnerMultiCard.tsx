import { useMemo, type ReactNode } from "react"
import { COLORS, focusedPanelBorder } from "@xupon/tuiminal-core/settings/theme"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import { Button } from "@tuiparts/react/button"
import type { RunnerExecution } from "../model/execution"
import { runnerVisualStatus } from "../model/status"
import { buildRunnerLogDocument, filterRunnerLogs } from "../rendering/log-document"
import { fitLine, formatDuration } from "../rendering/presentation"
import { runnerExecutionLabel, runnerStatusColor } from "../rendering/status"

export function RunnerMultiCard({
  execution,
  selected,
  focused,
  width,
  height,
  now,
  logStream,
  logFilter,
  showTimestamps,
  visible,
  onSelect,
  onZoom,
  overlay,
}: {
  execution: RunnerExecution
  selected: boolean
  focused: boolean
  width: number
  height: number
  now: number
  logStream: "all" | "stdout" | "stderr" | "system"
  logFilter: string
  showTimestamps: boolean
  visible: boolean
  onSelect: () => void
  onZoom: () => void
  overlay: ReactNode
}) {
  const logWidth = Math.max(1, width - 4)
  const colors = [
    COLORS.canvas,
    COLORS.text,
    COLORS.runner,
    COLORS.danger,
    COLORS.warning,
    COLORS.success,
  ].join(":")
  const document = useMemo(() => {
    void colors
    if (!visible) return ""
    const logs = filterRunnerLogs(execution.logs, logStream, logFilter).slice(
      -Math.max(1, height - 5),
    )
    return buildRunnerLogDocument(logs, { width: logWidth, showTimestamps, palette: COLORS })
  }, [visible, execution.logs, logStream, logFilter, height, logWidth, showTimestamps, colors])
  return (
    <Button
      id={`runner-multi-${execution.id}`}
      width={width}
      height={height}
      flexShrink={0}
      onPress={onSelect}
    >
      <box
        style={{
          position: "relative",
          width,
          height,
          flexShrink: 0,
          ...focusedPanelBorder(selected && focused, COLORS.runner),
          backgroundColor: COLORS.canvas,
          paddingLeft: 1,
          paddingRight: 1,
        }}
      >
        <box
          style={{
            height: 1,
            flexShrink: 0,
            flexDirection: "row",
            justifyContent: "space-between",
            backgroundColor: COLORS.panelRaised,
          }}
        >
          <text
            content={fitLine(execution.label, Math.max(1, logWidth - 5))}
            fg={selected ? COLORS.runner : COLORS.text}
          />
          <InlineButton label="[Z]" accent={COLORS.runner} onPress={onZoom} />
        </box>
        <text
          content={fitLine(
            `${runnerExecutionLabel(execution)} · ${formatDuration((execution.endedAt ?? now) - execution.startedAt)}`,
            logWidth,
          )}
          fg={runnerStatusColor(runnerVisualStatus(execution))}
          height={1}
        />
        <text content={fitLine(execution.displayCommand, logWidth)} fg={COLORS.muted} height={1} />
        <text
          content={document}
          wrapMode="none"
          style={{ flexGrow: 1, flexShrink: 1, bg: COLORS.canvas }}
        />
        {overlay}
      </box>
    </Button>
  )
}
