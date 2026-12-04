/** Each remote view registers the function actually dispatched in its focus scope. */
const dashboard = {
  openActions: "?",
  choosePane: "m",
  previousSection: "a",
  nextSection: "f",
  refresh: "r",
  openBrowser: "o",
  comment: "c",
  copyNumber: "y Ctrl+y",
  closeItem: "x",
  focusSearch: "/",
  createItem: "Ctrl+n",
  chooseProject: "Ctrl+p",
  copyUrl: "Shift+y",
  checkout: "Shift+c",
  react: "Shift+e",
  unassign: "Shift+a",
  reopen: "Shift+x",
}
const list = {
  moveUp: "Up k",
  moveDown: "Down j",
  openPreview: "Enter Right l",
  firstItem: "Home",
  lastItem: "End",
}
const preview = {
  backToList: "Esc Left h",
  previousPreviewTab: "z",
  nextPreviewTab: "v",
  pageDown: "Ctrl+d",
  pageUp: "Ctrl+u",
}
const scroll = { scrollUp: "Up k", scrollDown: "Down j" }
const comments = {
  previousComment: "Up k",
  nextComment: "Down j",
  reactToComment: "e",
  replyToComment: "Enter",
}
const pullRequest = {
  ...dashboard,
  openDiff: "d",
  toggleWatch: "w",
  updateBranch: "u",
  approveWorkflow: "Ctrl+a",
  markReady: "Shift+w",
  merge: "Shift+m",
}
const issue = { ...dashboard, editLabels: "Shift+l" }
const inbox = {
  openActions: "?",
  choosePane: "m",
  previousSection: "a",
  nextSection: "f",
  refresh: "r",
  openBrowser: "o",
  markRead: "Shift+m",
  saveThread: "b",
  markDone: "d",
  unsubscribe: "u",
  chooseProject: "Ctrl+p",
}
const { copyNumber: _number, copyUrl: _url, ...commitActions } = pullRequest
const { react: _reaction, ...issueActivityActions } = issue

export const GIT_REMOTE_ACTION_KEYS: Record<
  string,
  { legacy: string; keys: Record<string, string> }
> = {
  "pull-requests": { legacy: "pull-requests", keys: { ...pullRequest, ...list, approve: "v" } },
  "pull-request-preview": {
    legacy: "pull-requests",
    keys: { ...pullRequest, ...preview, ...scroll, expandDescription: "e" },
  },
  "pull-request-activity": {
    legacy: "pull-requests",
    keys: { ...pullRequest, ...preview, ...comments },
  },
  "pull-request-commits": {
    legacy: "pull-requests",
    keys: {
      ...commitActions,
      ...preview,
      previousCommit: "Up k",
      nextCommit: "Down j",
      copyCommitSha: "y Ctrl+y Shift+y",
      expandDescription: "e",
    },
  },
  "pull-request-files": {
    legacy: "pull-requests",
    keys: {
      ...pullRequest,
      ...preview,
      previousFile: "Up k",
      nextFile: "Down j",
      expandDescription: "e",
    },
  },
  "pull-request-diff": {
    legacy: "pull-requests",
    keys: {
      close: "Esc",
      nextPane: "Tab",
      focusFiles: "Left h",
      focusDiff: "Right l",
      moveUp: "Up k",
      moveDown: "Down j",
      previousHunk: "[",
      nextHunk: "]",
      changeLayout: "v",
      copyPath: "y",
      scrollLeft: "Shift+h Shift+Left",
      scrollRight: "Shift+l Shift+Right",
    },
  },
  "pull-request-palette-actions": { legacy: "pull-requests", keys: { assign: "a" } },
  "issue-palette-actions": { legacy: "issues", keys: { assign: "a" } },
  issues: { legacy: "issues", keys: { ...issue, ...list } },
  "issue-preview": {
    legacy: "issues",
    keys: { ...issue, ...preview, ...scroll, expandDescription: "e" },
  },
  "issue-activity": {
    legacy: "issues",
    keys: { ...issueActivityActions, ...preview, ...comments, reactToComment: "e Shift+e" },
  },
  inbox: {
    legacy: "inbox",
    keys: { ...inbox, moveUp: "Up k", moveDown: "Down j", openPreview: "Enter Right l" },
  },
  "inbox-preview": {
    legacy: "inbox",
    keys: { ...inbox, ...preview, ...scroll, expandDescription: "e" },
  },
  "inbox-activity": { legacy: "inbox", keys: { ...inbox, ...preview, ...comments } },
}
