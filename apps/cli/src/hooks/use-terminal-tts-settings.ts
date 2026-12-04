import { useCallback, useEffect, useRef, useState } from "react"
import type { TerminalTtsTarget } from "@xupon/tuiminal-core/settings/theme"
import type { TerminalTtsAvailability, TerminalTtsPlayback } from "@xupon/tuiminal-feature-terminal"
import { discoverTerminalTtsEngines, previewTerminalTts } from "../features/components"

const PLAYBACK_MESSAGES: Record<TerminalTtsPlayback, string> = {
  played: "Teste de voz concluído.",
  unavailable: "O mecanismo selecionado não está disponível. Atualize a detecção.",
  failed: "Não foi possível reproduzir a voz. Verifique o mecanismo e a saída de áudio.",
  cancelled: "Teste de voz interrompido.",
  invalid: "Digite de 1 a 1.000 caracteres para testar a voz.",
}

export function useTerminalTtsSettings() {
  const [engines, setEngines] = useState<TerminalTtsAvailability[]>([])
  const [detecting, setDetecting] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [status, setStatus] = useState("")
  const discovery = useRef<AbortController | null>(null)
  const playback = useRef<AbortController | null>(null)

  const stop = useCallback(() => {
    playback.current?.abort()
    playback.current = null
    setPlaying(false)
    setStatus("")
  }, [])

  const refresh = useCallback(async () => {
    stop()
    discovery.current?.abort()
    const controller = new AbortController()
    discovery.current = controller
    setDetecting(true)
    try {
      const found = await discoverTerminalTtsEngines(controller.signal)
      if (!controller.signal.aborted) setEngines(found)
    } catch {
      if (!controller.signal.aborted) {
        setEngines([])
        setStatus("Não foi possível detectar os mecanismos de voz. Tente novamente.")
      }
    } finally {
      if (!controller.signal.aborted) setDetecting(false)
    }
  }, [stop])

  useEffect(() => {
    void refresh()
    return () => {
      discovery.current?.abort()
      playback.current?.abort()
    }
  }, [refresh])

  const listen = async (target: TerminalTtsTarget | null, text: string) => {
    const engine = typeof target === "string" ? target : "custom"
    if (
      !target ||
      detecting ||
      !engines.some((candidate) => candidate.id === engine && candidate.available)
    )
      return
    stop()
    const controller = new AbortController()
    playback.current = controller
    setPlaying(true)
    setStatus("Reproduzindo voz…")
    const failure =
      engine === "custom"
        ? "Não foi possível reproduzir. Confira a função no ~/.bashrc e teste-a no Bash."
        : PLAYBACK_MESSAGES.failed
    try {
      const result = await previewTerminalTts(target, text, controller.signal)
      if (!controller.signal.aborted) {
        setStatus(result === "failed" ? failure : PLAYBACK_MESSAGES[result])
      }
    } catch {
      if (!controller.signal.aborted) setStatus(failure)
    } finally {
      if (!controller.signal.aborted) {
        playback.current = null
        setPlaying(false)
      }
    }
  }

  return { engines, detecting, playing, status, refresh, listen, stop }
}
