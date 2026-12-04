import { useEffect, useRef, type ReactNode, type RefObject } from "react"
import type { ScrollBoxRenderable } from "@opentui/core"
import { useRenderer } from "@opentui/react"
import { COLORS, LAYOUT } from "@xupon/tuiminal-core/settings/theme"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import type { RunnerExecution } from "../model/execution"
import { runnerGridLayout } from "../model/layout"
import { RunnerMultiCard } from "./RunnerMultiCard"

type MultiProcessPanelProps = {
  boxOverlay: (id: string) => ReactNode
  visibleMultiExecutions: RunnerExecution[]
  selectedExecution: RunnerExecution | undefined
  now: number
  logStream: "all" | "stdout" | "stderr" | "system"
  logFilter: string
  showTimestamps: boolean
  setSelectedExecutionId: (id: string) => void
  width: number
  height: number
  focused?: boolean
  onFocus?: () => void
  onZoom?: () => void
  scrollRef?: RefObject<ScrollBoxRenderable | null>
  visible?: boolean
}

export function MultiProcessPanel({
  boxOverlay,
  visibleMultiExecutions: executions,
  selectedExecution,
  now,
  logStream,
  logFilter,
  showTimestamps,
  setSelectedExecutionId,
  width,
  height,
  focused = false,
  onFocus,
  onZoom,
  scrollRef,
  visible = true,
}: MultiProcessPanelProps) {
  const ownRef = useRef<ScrollBoxRenderable | null>(null)
  const renderer = useRenderer()
  const ref = scrollRef ?? ownRef
  const { cardWidth, cardHeight } = runnerGridLayout(
    width - 1,
    height,
    executions.length,
    LAYOUT.gap,
  )
  const selectedId = selectedExecution?.id
  useEffect(() => {
    // Terminal geometry changes also require revealing the selected card.
    void width
    void height
    if (!visible || !selectedId) return
    // Reveal after native layout, including when a retained hidden grid becomes visible.
    const reveal = () => ref.current?.scrollChildIntoView(`runner-multi-${selectedId}`)
    renderer.once("frame", reveal)
    renderer.requestRender()
    return () => {
      renderer.off("frame", reveal)
    }
  }, [selectedId, width, height, visible, ref, renderer])
  return (
    <scrollbox
      ref={ref}
      id="runner-multi-grid"
      focusable
      scrollY
      style={{ flexGrow: 1, flexShrink: 1 }}
      contentOptions={{ flexDirection: "row", flexWrap: "wrap", gap: LAYOUT.gap }}
    >
      {executions.length ? (
        executions.map((execution) => (
          <RunnerMultiCard
            key={execution.id}
            execution={execution}
            selected={execution.id === selectedExecution?.id}
            width={cardWidth}
            height={cardHeight}
            {...{ focused, visible, now, logStream, logFilter, showTimestamps }}
            onSelect={() => {
              setSelectedExecutionId(execution.id)
              onFocus?.()
            }}
            onZoom={() => {
              setSelectedExecutionId(execution.id)
              onZoom?.()
            }}
            overlay={boxOverlay(`runner-multi-${execution.id}`)}
          />
        ))
      ) : (
        <text content={translateUi("Nenhum processo ativo para monitorar.")} fg={COLORS.muted} />
      )}
    </scrollbox>
  )
}
