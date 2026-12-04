import type { ReactNode } from "react"
import { ShortcutScope } from "@xupon/tuiminal-core/keyboard/react"
import { LAYOUT } from "@xupon/tuiminal-core/settings/theme"
import type { ViewMode } from "../../model/view"

/** Native controls and hints use the same mode as the workspace keyboard owner. */
export function GitBaseShortcutSurface({
  active,
  view,
  partialStage,
  children,
}: {
  active: boolean
  view: ViewMode
  partialStage: boolean
  children: ReactNode
}) {
  return (
    <ShortcutScope
      tool="git"
      context={partialStage ? "partial-stage" : view === "diff" ? "diffs" : "history"}
      active={active}
      rootId="git-diffs-workspace"
    >
      <box
        id="git-diffs-workspace"
        style={{
          position: "relative",
          flexGrow: 1,
          backgroundColor: LAYOUT.workspaceBackground,
          paddingX: LAYOUT.outerPadding,
        }}
      >
        {children}
      </box>
    </ShortcutScope>
  )
}
