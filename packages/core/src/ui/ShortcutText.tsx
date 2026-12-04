import type { TextProps } from "@opentui/react"
import { useMemo } from "react"
import { useShortcutHint } from "../keyboard/react"
import { shortcutLabel, type ShortcutRef } from "../keyboard/bindings"
import { translateUi } from "../i18n/index"
import { useShortcutAnimation } from "./shortcut-animation"
import { type ShortcutAnimation, shortcutContent } from "./shortcut-content"

export { ShortcutAnimationBoundary, useShortcutAnimation } from "./shortcut-animation"

type ShortcutTextProps = Omit<TextProps, "content" | "children"> & {
  content: string
  /** When provided, content is label text and the hint comes from this exact action. */
  shortcutRef?: ShortcutRef | undefined
  shortcutMapping?: boolean
  highlight?: boolean
  shortcutsMuted?: boolean | undefined
  shortcutColor?: string | undefined
  /** Explicit semantic exception, such as red tab-close shortcuts. */
  shortcutBaseColor?: string | undefined
  shortcutAnimation?: ShortcutAnimation | undefined
  /** Exact bracketed action keys to highlight in purple, such as the Terminal Master Key. */
  actionKeys?: readonly string[] | undefined
}

/** One native text node: keeps hit areas, wrapping and inherited label colors. */
export function ShortcutText({
  content,
  shortcutRef,
  highlight = true,
  shortcutMapping = true,
  shortcutsMuted = false,
  shortcutColor,
  shortcutBaseColor,
  shortcutAnimation,
  actionKeys,
  ...props
}: ShortcutTextProps) {
  const text = useShortcutHint(translateUi(content), highlight && shortcutMapping && !shortcutRef)
  const leading = text.match(/^\s*/)?.[0] ?? ""
  const trailing = text.trim() ? (text.match(/\s*$/)?.[0] ?? "") : ""
  const translated = shortcutRef
    ? leading +
      [shortcutLabel(shortcutRef.tool, shortcutRef.context, shortcutRef.action), text.trim()]
        .filter(Boolean)
        .join(" ") +
      trailing
    : text
  const defaultAnimation = useShortcutAnimation(
    !shortcutsMuted &&
      shortcutAnimation === undefined &&
      (highlight || shortcutColor !== undefined) &&
      translated.includes("["),
  )
  const animation = shortcutAnimation ?? defaultAnimation
  // Keyed by content so a new array literal for the same keys does not restyle the text.
  const actionKeyList = actionKeys?.join("\0") ?? ""
  const styled = useMemo(() => {
    const keys = actionKeyList ? actionKeyList.split("\0") : []
    return shortcutColor !== undefined
      ? shortcutContent(
          translated,
          shortcutColor,
          animation,
          keys,
          shortcutsMuted,
          shortcutBaseColor,
        )
      : highlight
        ? shortcutContent(translated, undefined, animation, keys, shortcutsMuted, shortcutBaseColor)
        : translated
  }, [
    translated,
    highlight,
    shortcutColor,
    shortcutBaseColor,
    animation,
    actionKeyList,
    shortcutsMuted,
  ])
  return <text {...props} content={styled} />
}
