import type { ShortcutRef } from "@xupon/tuiminal-core/keyboard/bindings"

const shared: Record<string, string> = {
  "open-preview": "openPreview",
  "back-to-list": "backToList",
  "toggle-description": "expandDescription",
  "comment-react": "reactToComment",
  "comment-reply": "replyToComment",
  "open-browser": "openBrowser",
  "copy-number": "copyNumber",
  "copy-url": "copyUrl",
  "edit-query": "focusSearch",
  refresh: "refresh",
  create: "createItem",
  "choose-box": "choosePane",
  "open-diff": "openDiff",
  "toggle-watch": "toggleWatch",
  "copy-sha": "copyCommitSha",
  "mutation:comment": "comment",
  "mutation:reaction": "react",
  "mutation:approve": "approve",
  "mutation:assign": "assign",
  "mutation:unassign": "unassign",
  "mutation:ready": "markReady",
  "mutation:close": "closeItem",
  "mutation:reopen": "reopen",
  "mutation:checkout": "checkout",
  "mutation:update-branch": "updateBranch",
  "mutation:merge": "merge",
  "mutation:approve-workflow": "approveWorkflow",
  "mutation:labels": "editLabels",
  list: "backToList",
  preview: "openPreview",
  open: "openBrowser",
  read: "markRead",
  save: "saveThread",
  done: "markDone",
  unsubscribe: "unsubscribe",
}
const tabs: Record<string, string> = {
  "tab-base": "showDiffs",
  "tab-pr": "showPullRequests",
  "tab-issues": "showIssues",
  "tab-inbox": "showInbox",
}

/** Palette-only mutations keep their own shortcuts when dashboard keys navigate instead. */
export function remoteActionShortcut(context: string, id: string): ShortcutRef | undefined {
  if (tabs[id]) return { tool: "git", context: "workspace", action: tabs[id] }
  const action = shared[id]
  if (!action) return undefined
  if (action === "assign")
    return {
      tool: "git",
      context: context.startsWith("pull-request")
        ? "pull-request-palette-actions"
        : "issue-palette-actions",
      action,
    }
  if (action === "approve") return { tool: "git", context: "pull-requests", action }
  return { tool: "git", context, action }
}
