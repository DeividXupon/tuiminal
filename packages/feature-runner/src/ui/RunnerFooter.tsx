import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import { RunnerCommandFooter } from "../ui/RunnerCommandFooter"
import type { RunnerFooterProps } from "./runner-view-types"

export function RunnerFooter(props: RunnerFooterProps) {
  const { id, footerHeight, pickerMode, projectAvailable, actionPalette } = props
  return (
    <box
      id={id ?? "runner-footer"}
      style={{ height: footerHeight, flexShrink: 0, flexDirection: "row" }}
    >
      {pickerMode === "closed" && projectAvailable === false ? (
        <InlineButton
          id="runner-action-palette-open"
          label="[?] Ações"
          accent={COLORS.runner}
          onPress={actionPalette.open}
        />
      ) : null}
      <RunnerFooterContent {...props} />
    </box>
  )
}
function RunnerFooterContent({
  pickerMode,
  projectSearchRef,
  setPickerMode,
  setProjectSearch,
  projectAvailable,
  openProjectPicker,
  focusPane,
  logFooterActions,
  footerHeight,
  footerActions,
}: RunnerFooterProps) {
  if (pickerMode !== "closed")
    return (
      <>
        <InlineButton
          label="[/] Buscar"
          accent={COLORS.runner}
          onPress={() => projectSearchRef.current?.focus()}
        />
        <InlineButton
          label="[Esc] Voltar"
          accent={COLORS.runner}
          onPress={() => {
            setPickerMode("closed")
            setProjectSearch("")
          }}
        />
      </>
    )
  if (projectAvailable === false)
    return (
      <InlineButton
        label="[N] Escolher projeto"
        accent={COLORS.runner}
        onPress={() => void openProjectPicker()}
      />
    )
  if (focusPane !== "commands")
    return (
      <RunnerCommandFooter
        id="runner-log-footer"
        actions={logFooterActions}
        height={footerHeight}
      />
    )
  return <RunnerCommandFooter actions={footerActions.commands} height={footerHeight} />
}
