import type { TextareaRenderable } from "@opentui/core"
import { ShortcutScope, useShortcutKeyHandler } from "@xupon/tuiminal-core/keyboard/react"
import type { ShortcutRef } from "@xupon/tuiminal-core/keyboard/bindings"
import type { RunnablePaletteAction } from "@xupon/tuiminal-core/ui/use-action-palette"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import { createElement, type ReactNode, type RefObject } from "react"
import type { DatabaseQueryResult } from "../model/types"

const COMPACT_LABELS: Record<string, string> = { runQuery: "▶", clearQuery: "×" }
const PALETTE_ACTIONS: Record<string, string> = {
  run: "runQuery",
  save: "saveQuery",
  clear: "clearQuery",
  create: "newRow",
  review: "reviewChanges",
}

export function useQueryShortcuts(
  result: DatabaseQueryResult | null,
  editorMode: boolean,
  editor: RefObject<TextareaRenderable | null>,
  elementId: (part: string) => string,
) {
  const context = !result?.columns.length
    ? "query"
    : editorMode || editor.current?.focused
      ? "query-editor"
      : "query-results"
  const mapKey = useShortcutKeyHandler(context)
  const reference = (action: string): ShortcutRef => ({ tool: "database", context, action })
  return {
    mapKey,
    button: (action: string, label: string) => ({
      shortcutRef: reference(action),
      label: translateUi(label).replace(/^\[[^\]]+\]\s*/, "") || (COMPACT_LABELS[action] ?? ""),
    }),
    paletteAction: (action: RunnablePaletteAction): RunnablePaletteAction => {
      const semantic = PALETTE_ACTIONS[action.id]
      return semantic ? { ...action, shortcut: "", shortcutRef: reference(semantic) } : action
    },
    render: (children: ReactNode) =>
      createElement(ShortcutScope, { context, rootId: elementId("workspace") }, children),
  }
}
