import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { handleSelectMouseDown, handleSelectMouseScroll } from "@xupon/tuiminal-core/ui/selectMouse"
import { runnerFlowVisualStatus } from "../model/layout"
import { runnerStatusLabel, runnerStatusMarker } from "../rendering/status"
import { paintRunnerStatusRows } from "../rendering/status-select"
import type { RunnerCommandPanelProps } from "./runner-view-types"

export function RunnerFlowList({
  navigation,
  onFocus,
}: {
  navigation: NonNullable<RunnerCommandPanelProps["flowNavigation"]>
  onFocus: () => void
}) {
  const { flows, states, selectedId, listRef, select, toggle } = navigation
  const options = flows.map((flow) => {
    const status = runnerFlowVisualStatus(states.get(flow.id) ?? [])
    const marker = runnerStatusMarker(status)
    return {
      name: `${marker} ${flow.label}`,
      description: translateUi(runnerStatusLabel(status)),
      marker,
      status,
      value: flow.id,
    }
  })
  if (!options.length)
    return (
      <text
        content={translateUi("Nenhum flow salvo. Use a paleta para configurar.")}
        fg={COLORS.muted}
      />
    )
  return (
    <select
      ref={listRef}
      id="runner-flow-list"
      options={options}
      selectedIndex={Math.max(
        0,
        flows.findIndex((flow) => flow.id === selectedId),
      )}
      keyBindings={[{ name: "space", action: "select-current" }]}
      onChange={(_, option) => {
        if (typeof option?.value === "string") select(option.value)
      }}
      onSelect={(_, option) => {
        const flow = flows.find((item) => item.id === option?.value)
        if (flow) toggle(flow)
      }}
      onMouseDown={(event) => {
        onFocus()
        handleSelectMouseDown(event, listRef.current, {
          optionCount: options.length,
          showDescription: true,
        })
      }}
      onMouseScroll={(event) => handleSelectMouseScroll(event, listRef.current)}
      renderAfter={paintRunnerStatusRows}
      showDescription
      showSelectionIndicator={false}
      showScrollIndicator
      wrapSelection
      style={{
        flexGrow: 1,
        flexShrink: 1,
        backgroundColor: COLORS.panel,
        focusedBackgroundColor: COLORS.panel,
        textColor: COLORS.text,
        focusedTextColor: COLORS.text,
        selectedTextColor: COLORS.text,
        selectedBackgroundColor: COLORS.diffModifiedBg,
        descriptionColor: COLORS.muted,
        selectedDescriptionColor: COLORS.muted,
      }}
    />
  )
}
