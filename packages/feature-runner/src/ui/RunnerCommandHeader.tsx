import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import type { RunnerCommandPanelProps } from "./runner-view-types"

export function RunnerCommandHeader({
  listMode,
  setListMode,
  commandListRef,
  processListRef,
  flowNavigation,
  changeCategory,
}: Pick<
  RunnerCommandPanelProps,
  | "listMode"
  | "setListMode"
  | "commandListRef"
  | "processListRef"
  | "flowNavigation"
  | "changeCategory"
>) {
  return (
    <box style={{ flexShrink: 0, flexDirection: "row", flexWrap: "wrap", minHeight: 1 }}>
      {(["commands", "active", "flows"] as const).map((mode) => (
        <InlineButton
          key={mode}
          id={`runner-${mode === "commands" ? "command" : mode}-mode`}
          label={{ commands: "Comandos", active: "Ativos", flows: "Flows" }[mode]}
          accent={COLORS.runner}
          active={listMode === mode}
          onPress={() => {
            if (changeCategory) return changeCategory(mode)
            setListMode(mode)
            setTimeout(() => {
              const ref =
                mode === "commands"
                  ? commandListRef
                  : mode === "active"
                    ? processListRef
                    : flowNavigation?.listRef
              ref?.current?.focus()
            }, 0)
          }}
        />
      ))}
    </box>
  )
}
