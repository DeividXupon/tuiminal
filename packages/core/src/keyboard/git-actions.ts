import { GIT_REMOTE_ACTION_KEYS } from "./git-remote-actions"
import type { ShortcutActionContexts, ShortcutActionDefinition } from "./action-types"

/** Actions describe the owning handler; legacy identities exist only for YAML migration. */
function actions(
  context: string,
  entries: Record<string, string>,
): Record<string, ShortcutActionDefinition> {
  return Object.fromEntries(
    Object.entries(entries).map(([name, value]) => {
      const defaultKeys = value.split(" ")
      return [
        name,
        {
          defaultKeys,
          dispatchKey: defaultKeys[0]!,
          legacy: defaultKeys.map((key) => ({ context, key })),
        },
      ]
    }),
  )
}

const navigation = {
  back: "Esc",
  activate: "Enter",
  nextPane: "Tab",
  moveUp: "Up k",
  moveDown: "Down j",
  moveLeft: "Left h",
  moveRight: "Right l",
}
const local = {
  ...navigation,
  openActions: "?",
  choosePane: "m",
  refresh: "r",
  focusTerminal: "t",
  showLog: "o",
  toggleGraph: "g",
  changeLayout: "v",
  chooseProject: "Ctrl+p",
  scrollLeft: "Shift+h Shift+Left",
  scrollRight: "Shift+l Shift+Right",
}
const picker = {
  close: "Esc",
  select: "Enter",
  moveUp: "Up k",
  moveDown: "Down j",
  focusSearch: "/",
}

export const GIT_SHORTCUT_ACTIONS: ShortcutActionContexts = {
  workspace: actions("workspace", {
    showDiffs: "1",
    showPullRequests: "2",
    showIssues: "3",
    showInbox: "4",
    toggleCompare: "c",
  }),
  diffs: actions("diffs", {
    ...local,
    stageSelection: "a",
    startPartialStage: "s",
    discardChanges: "d",
    previousHunk: "[",
    nextHunk: "]",
    toggleStage: "Space",
  }),
  history: actions("diffs", {
    ...local,
    showDiffs: "d",
    previousHunk: "[",
    nextHunk: "]",
  }),
  "partial-stage": actions("diffs", {
    apply: "Enter Esc",
    nextPane: "Tab",
    moveUp: "Up k",
    moveDown: "Down j",
    selectAvailable: "Left h",
    selectSelected: "Right l",
    toggleGranularity: "s",
    transferSelection: "Space",
    stayInPreview: "t",
    scrollLeft: "Shift+h Shift+Left",
    scrollRight: "Shift+l Shift+Right",
    openActions: "?",
    refresh: "r",
  }),
  console: actions("diffs", {
    dismiss: "Esc",
    focusFiles: "Tab",
    execute: "Enter",
    scrollUp: "Up",
    scrollDown: "Down",
    toggleExpanded: "F10",
    nextSuggestion: "Ctrl+n",
    previousSuggestion: "Ctrl+p",
    acceptSuggestion: "Ctrl+y",
  }),
  "action-palette": actions("diffs", {
    close: "Esc",
    activate: "Enter",
    nextPanel: "Tab",
    previousItem: "Up k",
    nextItem: "Down j",
    focusActions: "Left h",
    focusSide: "Right l",
    focusSearch: "/",
    toggle: "?",
  }),
  "pane-selection": actions("diffs", {
    close: "Esc m",
    activate: "Enter",
    moveUp: "Up k",
    moveDown: "Down j",
    moveLeft: "Left h",
    moveRight: "Right l",
  }),
  compare: actions("compare", {
    activate: "Enter",
    nextPane: "Tab",
    moveUp: "Up k",
    moveDown: "Down j",
    moveLeft: "Left h",
    moveRight: "Right l",
    returnToDiffs: "Esc",
    openActions: "?",
    choosePane: "m",
    pickBaseBranch: "b",
    pickComparedBranch: "t",
    changeLayout: "v",
    scrollLeft: "Shift+h Shift+Left",
    scrollRight: "Shift+l Shift+Right",
    refresh: "r",
    chooseProject: "Ctrl+p",
  }),
  ...Object.fromEntries(
    Object.entries(GIT_REMOTE_ACTION_KEYS).map(([context, definition]) => [
      context,
      actions(definition.legacy, definition.keys),
    ]),
  ),
  configuration: actions("configuration", {
    close: "Esc",
    activate: "Enter",
    toggle: "Space",
    moveUp: "Up k",
    moveDown: "Down j",
    create: "n",
    edit: "e",
    delete: "d",
    remove: "x",
  }),
  "configuration-section-editor": actions("configuration-section-editor", {
    close: "Esc",
    apply: "Enter",
    nextField: "Tab",
    previousField: "Shift+Tab",
    save: "Ctrl+s",
    nextSuggestion: "Ctrl+n",
    previousSuggestion: "Ctrl+p",
    acceptSuggestion: "Ctrl+y",
  }),
  "inbox-action-modal": actions("inbox-action-modal", {
    close: "Esc",
    activate: "Enter",
    submit: "Ctrl+s",
  }),
  "local-target-picker": actions("local-target-picker", {
    close: "Esc",
    select: "Enter",
    moveUp: "Up",
    moveDown: "Down",
    focusSearch: "/",
  }),
  "hub-create-modal": actions("hub-create-modal", {
    close: "Esc",
    activate: "Enter",
    nextField: "Tab",
    previousField: "Shift+Tab",
    submit: "Ctrl+s",
    toggleDraft: "d",
    togglePreview: "v",
  }),
  "hub-create-branch-picker": actions("hub-create-branch-picker", {
    ...picker,
    nextField: "Tab",
    toggleMerged: "m",
    refresh: "r",
  }),
  "hub-create-repository-picker": actions("hub-create-repository-picker", {
    ...picker,
    nextField: "Tab",
    refresh: "r",
  }),
  "pull-request-action-modal": actions("pull-request-action-modal", {
    close: "Esc",
    submit: "Ctrl+s",
    moveUp: "Up k",
    moveDown: "Down j",
    chooseFirstOption: "1",
    chooseSecondOption: "2",
    chooseThirdOption: "3",
    chooseFourthOption: "4",
    chooseFifthOption: "5",
    chooseSixthOption: "6",
    chooseSeventhOption: "7",
    chooseEighthOption: "8",
    chooseNinthOption: "9",
  }),
  "issue-action-modal": actions("issue-action-modal", {
    close: "Esc",
    submit: "Ctrl+s",
    chooseFirstOption: "1",
    chooseSecondOption: "2",
    chooseThirdOption: "3",
    chooseFourthOption: "4",
    chooseFifthOption: "5",
    chooseSixthOption: "6",
    chooseSeventhOption: "7",
    chooseEighthOption: "8",
    chooseNinthOption: "9",
  }),
  "compare-branch-picker": actions("compare-branch-picker", picker),
  "discard-changes-modal": actions("discard-changes-modal", { cancel: "Esc", discard: "d" }),
}

GIT_SHORTCUT_ACTIONS.workspace!.toggleCompare!.legacy = [
  { context: "workspace", key: "c" },
  { context: "compare", key: "c" },
]

export const GIT_OBSOLETE_SHORTCUTS = [
  { context: "diffs", key: "b" },
  { context: "diffs", key: "f" },
  { context: "workspace", key: "Ctrl+p" },
  { context: "inbox", key: "c" },
  { context: "issues", key: "Tab" },
  { context: "inbox", key: "Tab" },
] as const
