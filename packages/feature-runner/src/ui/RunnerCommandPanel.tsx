import { COLORS, focusedPanelBorder } from "@xupon/tuiminal-core/settings/theme"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import { DirectionalButton } from "@xupon/tuiminal-core/ui/DirectionalButton"
import { RunnerLoadingOverlay } from "../ui/RunnerLoadingOverlay"
import { nextRunnerCategory } from "../model/layout"
import { RunnerFlowList } from "./RunnerFlowList"
import { RunnerCommandHeader } from "./RunnerCommandHeader"
import { RunnerCommandList } from "./RunnerCommandList"
import type { RunnerCommandPanelProps } from "./runner-view-types"

export function RunnerCommandPanel({
  id,
  commandPanelRef,
  focusPane,
  listMode,
  commands,
  setListMode,
  commandListRef,
  activeExecutions,
  setSelectedExecutionId,
  processListRef,
  loading,
  commandPanelWidth,
  setFocusPane,
  manualInputRef,
  manualCommand,
  setManualCommand,
  runManualCommand,
  openSaveCommandModal,
  processOptions,
  selectedExecution,
  narrowRunner,
  setNarrowPane,
  discoveryError,
  commandOptions,
  selectedCommandIndex,
  selectCommand,
  toggleCommand,
  boxSelection,
  flowNavigation,
  changeCategory,
  stopExecution,
}: RunnerCommandPanelProps) {
  return (
    <box
      ref={commandPanelRef}
      id={id ?? "runner-command-panel"}
      focusable
      style={{
        position: "relative",
        height: "100%",
        flexShrink: 0,
        ...focusedPanelBorder(focusPane === "commands", COLORS.runner),
        backgroundColor: COLORS.panel,
        paddingLeft: 1,
        paddingRight: 1,
      }}
    >
      <RunnerCommandHeader
        {...{
          listMode,
          setListMode,
          commandListRef,
          processListRef,
          flowNavigation,
          changeCategory,
        }}
      />
      {listMode === "commands" ? (
        <>
          <box
            id="runner-command-input-row"
            style={{
              height: 1,
              width: commandPanelWidth - 4,
              flexDirection: "row",
              flexShrink: 0,
              backgroundColor: COLORS.panelRaised,
            }}
          >
            <InlineButton
              id="runner-command-input-shortcut"
              label="[/]"
              accent={COLORS.runner}
              backgroundColor={COLORS.panelRaised}
              onPress={() => {
                setFocusPane("commands")
                manualInputRef.current?.focus()
              }}
            />
            <input
              ref={manualInputRef}
              id="runner-command-input"
              value={manualCommand}
              placeholder="❯ Digite qualquer comando…"
              onInput={setManualCommand}
              onMouseDown={() => {
                setFocusPane("commands")
                manualInputRef.current?.focus()
              }}
              onSubmit={() => runManualCommand()}
              style={{
                flexGrow: 1,
                flexShrink: 1,
                minWidth: 1,
                backgroundColor: COLORS.panelRaised,
                focusedBackgroundColor: COLORS.panelRaised,
                textColor: COLORS.text,
                focusedTextColor: COLORS.text,
                cursorColor: COLORS.runner,
              }}
            />
          </box>
          {manualCommand.trim() ? (
            <box
              style={{
                height: 1,
                flexShrink: 0,
                flexDirection: "row",
                backgroundColor: COLORS.diffModifiedBg,
              }}
            >
              <InlineButton
                label="◆ Salvar comando [Ctrl+S]"
                accent={COLORS.warning}
                active
                onPress={openSaveCommandModal}
              />
            </box>
          ) : null}
        </>
      ) : null}
      {listMode === "flows" && flowNavigation ? (
        <RunnerFlowList navigation={flowNavigation} onFocus={() => setFocusPane("commands")} />
      ) : (
        <RunnerCommandList
          {...{
            listMode,
            processOptions,
            processListRef,
            activeExecutions,
            selectedExecution,
            setSelectedExecutionId,
            narrowRunner,
            setNarrowPane,
            setFocusPane,
            commandPanelWidth,
            discoveryError,
            commandOptions,
            commandListRef,
            selectedCommandIndex,
            selectCommand,
            toggleCommand,
            commands,
            stopExecution,
          }}
        />
      )}
      <box style={{ height: 1, flexShrink: 0, flexDirection: "row" }}>
        <DirectionalButton
          direction={-1}
          accent={COLORS.runner}
          onPress={() => (changeCategory ?? setListMode)(nextRunnerCategory(listMode, -1))}
        />
        <DirectionalButton
          direction={1}
          accent={COLORS.runner}
          onPress={() => (changeCategory ?? setListMode)(nextRunnerCategory(listMode, 1))}
        />
      </box>
      <RunnerLoadingOverlay active={listMode === "commands" && loading} kind="commands" />
      {boxSelection.overlay("runner-command-panel")}
    </box>
  )
}
