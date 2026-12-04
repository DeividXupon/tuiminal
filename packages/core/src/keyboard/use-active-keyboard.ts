import type { KeyEvent } from "@opentui/core"
import { useAppContext } from "@opentui/react"
import { useEffect, useEffectEvent } from "react"

/** Retained inactive workspaces keep their state without retaining input subscriptions. */
export function useActiveKeyboard(
  handler: (key: KeyEvent) => void,
  active: boolean,
  options?: { release?: boolean },
) {
  const { keyHandler } = useAppContext()
  const onKey = useEffectEvent(handler)
  const release = options?.release ?? false
  useEffect(() => {
    if (!active || !keyHandler) return
    keyHandler.on("keypress", onKey)
    if (release) keyHandler.on("keyrelease", onKey)
    return () => {
      keyHandler.off("keypress", onKey)
      if (release) keyHandler.off("keyrelease", onKey)
    }
  }, [active, keyHandler, release])
}
