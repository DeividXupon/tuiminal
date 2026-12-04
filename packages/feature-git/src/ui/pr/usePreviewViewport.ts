import type { ScrollBoxRenderable } from "@opentui/core"
import { useCallback, useRef, useState } from "react"

/** Bind wrapping to the viewport after the native scrollbar takes its column. */
export function usePreviewViewport() {
  const scrollRef = useRef<ScrollBoxRenderable | null>(null)
  const [contentWidth, setContentWidth] = useState<number>()
  const attachScroll = useCallback((scroll: ScrollBoxRenderable | null) => {
    scrollRef.current = scroll
    if (!scroll) return
    const measure = () => {
      if (scroll.viewport.width > 0) setContentWidth(scroll.viewport.width)
    }
    const onSizeChange = scroll.viewport.onSizeChange
    scroll.viewport.onSizeChange = () => {
      onSizeChange?.call(scroll.viewport)
      measure()
    }
    measure()
    return () => {
      scroll.viewport.onSizeChange = onSizeChange
      if (scrollRef.current === scroll) scrollRef.current = null
    }
  }, [])
  return { scrollRef, attachScroll, contentWidth }
}
