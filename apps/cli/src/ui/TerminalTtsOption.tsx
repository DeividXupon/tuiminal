import { Button } from "@tuiparts/react/button"
import { displayWidth, truncateDisplay } from "@xupon/tuiminal-core/i18n/index"
import { COLORS } from "@xupon/tuiminal-core/settings/theme"

export function TerminalTtsOption({
  id,
  label,
  detail = "",
  selected,
  disabled = false,
  width,
  onPress,
}: {
  id: string
  label: string
  detail?: string
  selected: boolean
  disabled?: boolean
  width: number
  onPress: () => void
}) {
  const stacked = Boolean(detail) && width < 48
  const detailWidth = stacked ? width - 2 : Math.min(displayWidth(detail), Math.floor(width / 2))
  const labelWidth = Math.max(1, width - 2 - (stacked || !detail ? 0 : detailWidth + 1))
  return (
    <Button
      id={id}
      width="100%"
      height={stacked ? 2 : 1}
      flexShrink={0}
      disabled={disabled}
      onPress={onPress}
    >
      {() => (
        <box
          style={{
            width: "100%",
            height: stacked ? 2 : 1,
            flexDirection: "row",
            backgroundColor: selected ? COLORS.panelRaised : COLORS.panel,
          }}
        >
          <text content={selected ? "▸ " : "  "} style={{ width: 2, fg: COLORS.focus }} />
          <box style={{ flexGrow: 1, minWidth: 0, flexDirection: stacked ? "column" : "row" }}>
            <text
              content={truncateDisplay(label, labelWidth)}
              wrapMode="none"
              style={{
                flexGrow: stacked ? 0 : 1,
                height: 1,
                fg: disabled ? COLORS.muted : selected ? COLORS.focus : COLORS.text,
              }}
            />
            {detail && (
              <text
                content={truncateDisplay(detail, Math.max(1, detailWidth))}
                wrapMode="none"
                style={{ height: 1, flexShrink: 0, fg: COLORS.muted }}
              />
            )}
          </box>
        </box>
      )}
    </Button>
  )
}
