import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import type { RunnerCommandFooterAction } from "./RunnerCommandFooter"

type FooterOptions = {
  selectedCommandState: string | undefined
  hasCommand: boolean
  savedCommand: boolean
  hasProfiles: boolean
  hasExecution: boolean
  hasLogs: boolean
  historyExpanded: boolean
  shortRunner: boolean
  paletteOpen: boolean
  filterActive: boolean
  streamActive: boolean
  showTimestamps: boolean
  focusLogPane: () => void
  focusCommandPane: () => void
  toggleCommand: () => void
  chooseBox: () => void
  toggleViewMode: () => void
  toggleHistoryPane: () => void
  cycleEnvironmentProfile: () => void
  deleteSelectedSavedCommand: () => void
  openConfiguration: () => void
  openPalette: () => void
  openFilter: () => void
  submitFilter: () => void
  closeFilter: () => void
  cycleLogStream: () => void
  toggleTimestamps: () => void
  copySelectedLogs: () => void
  exportSelectedLogs: () => void
  clearSelectedLogs: () => void
  viewMode?: "single" | "multi"
  zoomed?: boolean
  toggleZoom?: () => void
}

export function runnerFooterActions(options: FooterOptions) {
  const {
    selectedCommandState,
    hasCommand,
    hasExecution,
    historyExpanded,
    paletteOpen,
    filterActive,
    focusLogPane,
    focusCommandPane,
    toggleCommand,
    toggleViewMode,
    toggleHistoryPane,
    openPalette,
    openFilter,
    submitFilter,
    closeFilter,
  } = options
  const selectedCommandActive =
    selectedCommandState === "running" || selectedCommandState === "stopping"
  const common: RunnerCommandFooterAction[] = [
    {
      id: "runner-footer-multi",
      label: options.viewMode === "multi" ? "[Shift+M] Único" : "[Shift+M] Multi",
      onPress: toggleViewMode,
    },
    {
      id: "runner-footer-zoom",
      label: options.zoomed ? "[Z] Restaurar" : "[Z] Ampliar",
      onPress: () => options.toggleZoom?.(),
    },
    {
      id: "runner-action-palette-open",
      label: "[?] Ações",
      active: paletteOpen,
      onPress: openPalette,
    },
  ]
  const commands: RunnerCommandFooterAction[] = [
    {
      id: "runner-footer-open",
      label: selectedCommandActive ? "[Enter] Parar" : "[Enter] Rodar",
      accent: selectedCommandActive ? COLORS.danger : COLORS.runner,
      disabled: !hasCommand || selectedCommandState === "stopping",
      onPress: toggleCommand,
    },
    { id: "runner-footer-log", label: "[L/→] Log", onPress: focusLogPane },
    ...common,
  ]
  const log: RunnerCommandFooterAction[] = [
    { id: "runner-footer-list", label: "[H/←] Lista", onPress: focusCommandPane },
    {
      id: "runner-footer-filter",
      label: "[F] Filtro",
      active: filterActive,
      disabled: !hasExecution,
      onPress: openFilter,
    },
    {
      id: "runner-footer-history",
      label: historyExpanded ? "[S] Recolher" : "[S] Histórico",
      onPress: toggleHistoryPane,
    },
    ...common,
  ]
  // While the filter input owns typing, letters are text, not log shortcuts.
  const filter: RunnerCommandFooterAction[] = [
    { id: "runner-footer-filter-apply", label: "[Enter] Aplicar", onPress: submitFilter },
    { id: "runner-footer-filter-close", label: "[Esc] Fechar", onPress: closeFilter },
  ]
  return { commands, log, filter }
}
