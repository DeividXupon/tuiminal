import type { PullRequestPreviewTab } from "./pr/types"
import type { IssuePreviewTab } from "./issue/types"

export function pullRequestShortcutContext(
  focus: "list" | "preview",
  tab: PullRequestPreviewTab,
  hasComments: boolean,
) {
  if (focus === "list") return "pull-requests"
  if (tab === "activity" && hasComments) return "pull-request-activity"
  if (tab === "commits") return "pull-request-commits"
  if (tab === "files") return "pull-request-files"
  return "pull-request-preview"
}

export function issueShortcutContext(
  focus: "list" | "preview",
  tab: IssuePreviewTab,
  hasComments: boolean,
) {
  if (focus === "list") return "issues"
  return tab === "activity" && hasComments ? "issue-activity" : "issue-preview"
}

export function inboxShortcutContext(
  focus: "list" | "preview",
  tab: IssuePreviewTab,
  conversation: boolean,
) {
  if (focus === "list") return "inbox"
  return tab === "activity" && conversation ? "inbox-activity" : "inbox-preview"
}
