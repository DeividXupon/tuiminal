import type { ShortcutRef } from "@xupon/tuiminal-core/keyboard/bindings"
import type { GitBaseActionId, GitBaseActionState } from "../model/base-actions"

export function gitPaletteSideBlockedReason(state: GitBaseActionState) {
  if (state.partialStage) return "Conclua o stage parcial"
  return state.busy || state.stagePending ? "Operação Git em andamento" : null
}

export function gitBasePaletteContext(state: GitBaseActionState, selectingPane: boolean) {
  if (selectingPane) return "pane-selection"
  if (state.partialStage) return "partial-stage"
  return state.view === "diff" ? "diffs" : "history"
}

/** The palette displays commands from several owners; resolve each at its actual source. */
export function gitBaseActionShortcut(
  id: GitBaseActionId,
  state: GitBaseActionState,
): ShortcutRef | undefined {
  const local = state.view === "diff" ? "diffs" : "history"
  const references: Partial<Record<GitBaseActionId, readonly [string, string]>> = {
    "open-selection": ["diffs", "activate"],
    "stage-file": ["diffs", "toggleStage"],
    "stage-selection": ["diffs", "stageSelection"],
    discard: ["diffs", "discardChanges"],
    "partial-stage": ["diffs", "startPartialStage"],
    "diff-layout": [local, "changeLayout"],
    "show-diff": ["history", "showDiffs"],
    log: [local, "showLog"],
    graph: [local, "toggleGraph"],
    "next-commit": ["history", "moveDown"],
    "previous-commit": ["history", "moveUp"],
    "open-commit": ["history", "activate"],
    "focus-terminal": [local, "focusTerminal"],
    "choose-box": [local, "choosePane"],
    "partial-toggle-mode": ["partial-stage", "toggleGranularity"],
    "partial-transfer": ["partial-stage", "transferSelection"],
    "partial-apply": ["partial-stage", "apply"],
    "tab-pr": ["workspace", "showPullRequests"],
    "tab-issues": ["workspace", "showIssues"],
    "tab-inbox": ["workspace", "showInbox"],
    compare: ["workspace", "toggleCompare"],
    refresh: [state.partialStage ? "partial-stage" : local, "refresh"],
    "local-configuration": [local, "chooseProject"],
  }
  const reference = references[id]
  return reference ? { tool: "git", context: reference[0], action: reference[1] } : undefined
}
