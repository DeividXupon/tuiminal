import { shortcutLabel, shortcutMatches } from "../keyboard/bindings"
import {
  type ActionPaletteAction,
  actionPaletteActionEnabled,
  actionPaletteActionForKey,
} from "./action-palette"

type PaletteShortcutKey = Parameters<typeof actionPaletteActionForKey>[1]

export function configuredPaletteActions<Action extends ActionPaletteAction>(
  actions: readonly Action[],
): Action[] {
  return actions.map((action) => {
    const ref = action.shortcutRef
    return ref ? { ...action, shortcut: shortcutLabel(ref.tool, ref.context, ref.action) } : action
  })
}

export function configuredPaletteActionForKey<Action extends ActionPaletteAction>(
  actions: readonly Action[],
  physical: PaletteShortcutKey,
  mapped: PaletteShortcutKey,
): Action | null {
  // A shifted command in another context outranks an implicit uppercase alias.
  // Disabled exact commands also reserve their key, instead of invoking an alias.
  const exact = actions.find((action) => {
    const ref = action.shortcutRef
    return (
      ref &&
      action.key &&
      shortcutMatches(ref.tool, ref.context, ref.action, physical, { allowShiftAlias: false })
    )
  })
  if (exact) return actionPaletteActionEnabled(exact) ? exact : null
  const referenced = actions.find((action) => {
    const ref = action.shortcutRef
    return (
      ref &&
      action.key &&
      actionPaletteActionEnabled(action) &&
      shortcutMatches(ref.tool, ref.context, ref.action, physical)
    )
  })
  return (
    referenced ??
    actionPaletteActionForKey(
      actions.filter((action) => !action.shortcutRef),
      mapped,
    )
  )
}
