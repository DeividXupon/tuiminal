import { COLORS, focusedPanelBorder, LAYOUT } from "@xupon/tuiminal-core/settings/theme"
import { ShortcutText } from "@xupon/tuiminal-core/ui/ShortcutText"
import { RunnerDetailHeader } from "./RunnerDetailHeader"
import { RunnerHistoryPanel } from "./RunnerHistoryPanel"
import type { RunnerLogPanelProps } from "./runner-view-types"

export function RunnerLogPanel({
  id,
  focusPane,
  shortRunner,
  logWidth,
  selectedExecution,
  now,
  logFilterOpen,
  attachLogFilter,
  logFilter,
  dispatchLogPreferences,
  submitLogFilter,
  logFilterRef,
  logScrollRef,
  selectedLogs,
  selectedLogDocument,
  logHeight,
  boxSelection,
  selectedProcessHandle,
  processInputRef,
  processInput,
  setProcessInput,
  submitProcessInput,
  setFocusPane,
  historyExpanded,
  historyPanelRef,
  historyPanelHeight,
  toggleHistoryPane,
  historyOptions,
  historyListRef,
  selectedHistoryIndex,
  setSelectedExecutionId,
  focusLogPane,
  projectExecutions,
  selectedCommand,
  projectName,
  previousExecution,
  attempt,
  selectedFlow,
  flowStates,
  commands,
}: RunnerLogPanelProps) {
  return (
    <box
      id={id ?? "runner-log-surface"}
      style={{
        flexGrow: 1,
        ...focusedPanelBorder(focusPane === "log", COLORS.runner),
        backgroundColor: LAYOUT.alternatePanel,
        paddingLeft: 1,
        paddingRight: 1,
      }}
    >
      <RunnerDetailHeader
        {...{
          selectedExecution,
          selectedCommand,
          projectName,
          previousExecution,
          attempt,
          now,
          selectedFlow,
          flowStates,
          commands,
          logWidth,
        }}
      />

      {logFilterOpen ? (
        <input
          ref={attachLogFilter}
          id="runner-log-filter"
          value={logFilter}
          placeholder="Filtrar log…"
          onInput={(value) => dispatchLogPreferences({ type: "filter", value })}
          onSubmit={submitLogFilter}
          onMouseDown={() => logFilterRef.current?.focus()}
          width={Math.max(8, logWidth)}
          style={{
            backgroundColor: COLORS.panelRaised,
            focusedBackgroundColor: COLORS.panelRaised,
            textColor: COLORS.text,
            focusedTextColor: COLORS.text,
            cursorColor: COLORS.runner,
          }}
        />
      ) : null}

      <box id="runner-log-panel" style={{ position: "relative", flexGrow: 1, flexShrink: 1 }}>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: native focusable terminal scrollbox owns mouse focus. */}
        <scrollbox
          ref={logScrollRef}
          id="runner-log-scroll"
          focusable
          scrollY
          stickyScroll
          stickyStart="bottom"
          viewportCulling
          onMouseDown={() => setFocusPane("log")}
          style={{
            flexGrow: 1,
            flexShrink: 1,
            backgroundColor: COLORS.canvas,
            paddingLeft: 1,
            paddingRight: 1,
          }}
          verticalScrollbarOptions={{
            trackOptions: {
              backgroundColor: COLORS.canvas,
              foregroundColor: COLORS.border,
            },
          }}
        >
          {selectedLogs.length ? (
            <text
              content={selectedLogDocument}
              wrapMode="none"
              style={{
                width: "100%",
                height: selectedLogs.length,
                flexShrink: 0,
                bg: COLORS.canvas,
              }}
            />
          ) : (
            <box
              style={{
                minHeight: Math.min(3, logHeight),
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ShortcutText
                content="Selecione um comando e pressione [Enter]."
                style={{ fg: COLORS.text }}
              />
              <text content="A saída aparecerá aqui em tempo real." style={{ fg: COLORS.muted }} />
            </box>
          )}
        </scrollbox>
        {boxSelection.overlay("runner-log-panel")}
      </box>

      {selectedProcessHandle ? (
        <input
          ref={processInputRef}
          id="runner-process-input"
          value={processInput}
          placeholder={
            selectedProcessHandle.interactive ? "⌨ Entrada PTY…" : "⌨ Enviar para stdin…"
          }
          onInput={setProcessInput}
          onSubmit={submitProcessInput}
          onMouseDown={() => {
            setFocusPane("log")
            processInputRef.current?.focus()
          }}
          width={Math.max(8, logWidth)}
          style={{
            backgroundColor: COLORS.panelRaised,
            focusedBackgroundColor: COLORS.panelRaised,
            textColor: COLORS.text,
            focusedTextColor: COLORS.text,
            cursorColor: COLORS.runner,
          }}
        />
      ) : null}

      <RunnerHistoryPanel
        {...{
          shortRunner,
          historyExpanded,
          historyPanelRef,
          historyPanelHeight,
          focusPane,
          toggleHistoryPane,
          historyOptions,
          historyListRef,
          selectedHistoryIndex,
          setSelectedExecutionId,
          focusLogPane,
          setFocusPane,
          boxSelection,
          projectExecutions,
        }}
      />
    </box>
  )
}
