export type ShortcutTool = "global" | "database" | "git" | "runner" | "http" | "terminal"

export type ShortcutRef = { tool: ShortcutTool; context: string; action: string }

export type GlobalShortcutAction =
  | "focusSearch"
  | "openActions"
  | "previousTab"
  | "nextTab"
  | "previousNestedTab"
  | "nextNestedTab"
  | "choosePane"
  | "moveUp"
  | "moveDown"
  | "moveLeft"
  | "moveRight"
  | "save"
  | "toggleMaximize"
  | "previousPage"
  | "nextPage"

export type ShortcutActionDefinition = {
  defaultKeys: readonly string[]
  /** Shared controls are configured exclusively in config.yml, under shortcuts.common. */
  globalAction?: GlobalShortcutAction
  /** An action such as a two-option selector may consume several global directions. */
  globalActions?: readonly GlobalShortcutAction[]
  /** Former keys now owned by a separate shared action in this context. */
  removedDefaultKeys?: readonly string[]
  /** Reassign a former mnemonic when it conflicts with a new shared navigation key. */
  defaultKeyReplacements?: Readonly<Record<string, string>>
  /** Effective built-in keys for retaining existing hint spelling before customization. */
  hintDefaultKeys?: readonly string[]
  /** Internal event understood by the existing owner, never a public action identifier. */
  dispatchKey: string
  /** Historical YAML entries which controlled this action. */
  legacy?: readonly { context: string; key: string }[]
}

export type ShortcutActionContexts = Record<string, Record<string, ShortcutActionDefinition>>
export type ShortcutBindings = Record<string, Record<string, string[]>>
