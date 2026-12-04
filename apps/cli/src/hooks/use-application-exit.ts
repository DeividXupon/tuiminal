import { useCallback, useRef, useState, type RefObject } from "react"
import { shutdownTools } from "../feature-registry"
import { loadedFeature } from "../features/registry"
import type { ToolId } from "../tool-catalog"

type ExitRenderer = { destroy: () => void }
type ExitKey = {
  name: string
  ctrl?: boolean
  defaultPrevented?: boolean
  preventDefault: () => void
  stopPropagation: () => void
}

export function applicationExitKey(key: ExitKey) {
  if (key.defaultPrevented) return null
  key.preventDefault()
  key.stopPropagation()
  const name = key.name.toLowerCase()
  if (name === "escape" || name === "n" || (key.ctrl && name === "c")) return "cancel"
  if (name === "q" || name === "return" || name === "enter") return "confirm"
  return null
}

export function useApplicationExit(renderer: ExitRenderer, visitedTabs: RefObject<Set<ToolId>>) {
  const [open, setOpen] = useState(false)
  const openRef = useRef(false)
  const quitting = useRef(false)
  const [closing, setClosing] = useState(false)
  const [reasons, setReasons] = useState({ terminals: false, http: false })
  const httpUnsavedChanges = useRef(false)
  const track = useCallback((dirty: boolean) => {
    httpUnsavedChanges.current = dirty
  }, [])
  const quit = useCallback(
    async (force = false) => {
      if (quitting.current) return
      const terminals =
        visitedTabs.current.has("terminal") &&
        Boolean(loadedFeature("terminal")?.hasActiveTermAgentsProcesses())
      if ((httpUnsavedChanges.current || terminals) && !force) {
        setReasons({ terminals, http: httpUnsavedChanges.current })
        openRef.current = true
        setOpen(true)
        return
      }
      quitting.current = true
      setClosing(true)
      await shutdownTools(visitedTabs.current)
      renderer.destroy()
    },
    [renderer, visitedTabs],
  )
  const close = useCallback(() => {
    if (quitting.current) return
    setOpen(false)
    setTimeout(() => {
      openRef.current = false
    }, 0)
  }, [])
  const guardKey = useCallback(
    (key: ExitKey) => {
      if (!openRef.current) return
      const action = applicationExitKey(key)
      if (action === "cancel") close()
      else if (action === "confirm") void quit(true)
    },
    [close, quit],
  )
  return { open, closing, reasons, close, track, quit, guardKey }
}
