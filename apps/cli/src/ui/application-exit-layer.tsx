import { MountWhen } from "@xupon/tuiminal-core/ui/MountWhen"
import { ApplicationExitModal } from "./ApplicationExitModal"
import type { useApplicationExit } from "../hooks/use-application-exit"

export function applicationExitLayer(
  exit: ReturnType<typeof useApplicationExit>,
  terminal: { width: number; height: number },
) {
  return (
    <MountWhen when={exit.open}>
      <ApplicationExitModal
        reasons={exit.reasons}
        closing={exit.closing}
        terminalWidth={terminal.width}
        terminalHeight={terminal.height}
        onConfirm={() => void exit.quit(true)}
        onClose={exit.close}
      />
    </MountWhen>
  )
}
