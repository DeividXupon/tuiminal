import { InlineButton, type InlineButtonProps } from "./InlineButton"
import { directionalShortcutLabel, type DirectionalShortcutLevel } from "./directional-shortcut"
import { formatShortcutHints } from "../keyboard/bindings"

type DirectionalButtonProps = Omit<InlineButtonProps, "label"> & {
  direction: -1 | 1
  level?: DirectionalShortcutLevel
}

export function DirectionalButton({ direction, level, ...props }: DirectionalButtonProps) {
  return (
    <InlineButton
      {...props}
      shortcutMapping={false}
      label={
        formatShortcutHints("global", "common", directionalShortcutLabel(direction, level)) ||
        (direction === -1 ? "←" : "→")
      }
    />
  )
}
