import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import { ModalSurface } from "@xupon/tuiminal-core/ui/ModalSurface"
import type { BoxRenderable } from "@opentui/core"
import { useKeyboard, useRenderer } from "@opentui/react"
import { useEffect, useRef } from "react"
import { applicationExitKey } from "../hooks/use-application-exit"

export function ApplicationExitModal({
  reasons,
  closing,
  terminalWidth,
  terminalHeight,
  onConfirm,
  onClose,
}: {
  reasons: { terminals: boolean; http: boolean }
  closing: boolean
  terminalWidth: number
  terminalHeight: number
  onConfirm: () => void
  onClose: () => void
}) {
  const renderer = useRenderer()
  const modalRef = useRef<BoxRenderable | null>(null)
  useKeyboard((key) => {
    const action = applicationExitKey(key)
    if (closing) return
    if (action === "cancel") onClose()
    else if (action === "confirm") onConfirm()
  })
  useEffect(() => {
    renderer.currentFocusedRenderable?.blur()
    const timer = setTimeout(() => modalRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [renderer])
  const width = Math.max(1, Math.min(72, terminalWidth - 2))
  return (
    <ModalSurface
      id={reasons.terminals ? "terminal-exit-modal" : "unsaved-changes-exit-modal"}
      dialogRef={modalRef}
      width={width}
      height={Math.max(1, terminalHeight - 2)}
      fitContent
      zIndex={1100}
      borderColor={COLORS.border}
      backgroundColor={COLORS.panel}
      onBackdropPress={onClose}
    >
      <text
        content={translateUi(
          reasons.terminals ? "SAIR COM TERMINAIS ATIVOS?" : "SAIR COM ALTERAÇÕES NÃO SALVAS?",
        )}
        style={{ fg: COLORS.text }}
      />
      {reasons.terminals && (
        <text
          content={translateUi(
            "Terminais nativos serão encerrados; sessões persistentes serão apenas desconectadas.",
          )}
          style={{ fg: COLORS.muted }}
        />
      )}
      {reasons.http && (
        <text
          content={translateUi("Há requests HTTP modificados. Se sair agora, eles serão perdidos.")}
          style={{ fg: COLORS.muted }}
        />
      )}
      {closing && <text content={translateUi("Encerrando...")} style={{ fg: COLORS.muted }} />}
      <box style={{ height: 1, flexShrink: 0, flexDirection: "row", justifyContent: "flex-end" }}>
        <InlineButton
          id="application-exit-no"
          label="[Esc] Não"
          shortcutMapping={false}
          disabled={closing}
          onPress={onClose}
        />
        <InlineButton
          id="application-exit-yes"
          label="[Enter] Sim"
          shortcutMapping={false}
          disabled={closing}
          accent={COLORS.danger}
          onPress={onConfirm}
        />
      </box>
    </ModalSurface>
  )
}
