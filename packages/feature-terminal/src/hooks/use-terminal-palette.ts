import { CliRenderEvents, type TerminalColors } from "@opentui/core"
import { useRenderer } from "@opentui/react"
import { useEffect, useState } from "react"
import { DEFAULT_TERMINAL_BACKGROUND, hostTerminalPalette } from "../rendering/terminal-palette"

/** One host-palette subscription serves every mounted terminal pane. */
export function useTerminalPalette() {
  const renderer = useRenderer()
  const [palette, setPalette] = useState({
    sequence: "",
    backgroundColor: DEFAULT_TERMINAL_BACKGROUND,
  })
  useEffect(() => {
    let mounted = true
    const applyPalette = (colors: TerminalColors) => {
      if (!mounted) return
      setPalette((previous) => {
        const next = hostTerminalPalette(colors, previous.backgroundColor)
        return next.sequence === previous.sequence &&
          next.backgroundColor === previous.backgroundColor
          ? previous
          : next
      })
    }
    renderer.on(CliRenderEvents.PALETTE, applyPalette)
    void renderer
      .getPalette({ size: 16 })
      .then(applyPalette)
      .catch(() => {})
    return () => {
      mounted = false
      renderer.off(CliRenderEvents.PALETTE, applyPalette)
    }
  }, [renderer])
  return palette
}
