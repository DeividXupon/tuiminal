import type { ShortcutActionContexts, ShortcutActionDefinition, ShortcutTool } from "./action-types"

type SharedAction = NonNullable<ShortcutActionDefinition["globalAction"]>
type Registries = Record<ShortcutTool, ShortcutActionContexts>

/** Shared ownership follows behavior, never the spelling of a physical key. */
export function applySharedActionContexts(registries: Registries): void {
  const mark = (
    tool: ShortcutTool,
    contexts: readonly string[],
    actions: Record<string, SharedAction>,
  ) => {
    for (const context of contexts) {
      for (const [action, globalAction] of Object.entries(actions)) {
        const definition = registries[tool][context]?.[action]
        if (!definition) throw new Error(`Missing shared shortcut ${tool}.${context}.${action}`)
        definition.globalAction = globalAction
      }
    }
  }

  const gitPreview = [
    "pull-request-preview",
    "pull-request-activity",
    "pull-request-commits",
    "pull-request-files",
    "issue-preview",
    "issue-activity",
    "inbox-preview",
    "inbox-activity",
  ]
  const gitRemote = ["pull-requests", "issues", "inbox", ...gitPreview]
  mark("git", ["diffs", "history", "partial-stage", "compare", ...gitRemote], {
    openActions: "openActions",
  })
  mark("git", ["action-palette"], { focusSearch: "focusSearch", toggle: "openActions" })
  mark("git", gitRemote, { previousSection: "previousTab", nextSection: "nextTab" })
  mark("git", gitPreview, {
    previousPreviewTab: "previousNestedTab",
    nextPreviewTab: "nextNestedTab",
  })
  mark(
    "git",
    [
      ...gitRemote.filter((context) => !context.startsWith("inbox")),
      "local-target-picker",
      "hub-create-branch-picker",
      "hub-create-repository-picker",
      "compare-branch-picker",
    ],
    { focusSearch: "focusSearch" },
  )

  mark("database", ["workspace", "query", "query-editor", "query-results"], {
    openActions: "openActions",
  })
  mark("database", ["workspace"], {
    focusSearch: "focusSearch",
    previousTable: "previousTab",
    nextTable: "nextTab",
  })
  mark("database", ["connection-modal"], {
    previousDriver: "previousTab",
    nextDriver: "nextTab",
  })

  mark("http", ["workspace", "url", "request", "response", "navigation", "collection-settings"], {
    openActions: "openActions",
  })
  mark("http", ["request", "collection-settings"], {
    previousSection: "previousTab",
    nextSection: "nextTab",
    previousNestedSection: "previousNestedTab",
    nextNestedSection: "nextNestedTab",
  })
  mark("http", ["response"], {
    previousView: "previousTab",
    nextView: "nextTab",
    previousDetailView: "previousNestedTab",
    nextDetailView: "nextNestedTab",
  })

  const runnerMulti = ["workspace-multi", "workspace-unavailable-multi"]
  mark(
    "runner",
    [
      "workspace",
      "workspace-unavailable",
      ...runnerMulti,
      "workspace-list",
      "workspace-multi-list",
    ],
    {
      showActions: "openActions",
    },
  )
  mark("runner", ["workspace-list", "workspace-multi-list"], {
    previousCategory: "previousTab",
    nextCategory: "nextTab",
  })
  mark("runner", ["project-picker"], { focusSearch: "focusSearch" })

  mark("terminal", ["actions", "agent-project-picker"], { focusSearch: "focusSearch" })
  mark("terminal", ["actions"], {
    previousAgentProvider: "previousNestedTab",
    nextAgentProvider: "nextNestedTab",
  })
}
