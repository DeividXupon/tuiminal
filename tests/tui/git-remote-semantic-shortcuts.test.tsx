import "./setup"
import { afterEach, expect, test } from "bun:test"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act, useState } from "react"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { ShortcutScope } from "../../packages/core/src/keyboard/react"
import { ShortcutText } from "../../packages/core/src/ui/ShortcutText"
import { demoPullRequestDetails } from "../../packages/feature-git/src/model/pr/detail-fixtures"
import { DEMO_PULL_REQUESTS } from "../../packages/feature-git/src/model/pr/fixtures"
import type { PullRequestPreviewTab } from "../../packages/feature-git/src/model/pr/types"
import {
  issueShortcutContext,
  pullRequestShortcutContext,
  inboxShortcutContext,
} from "../../packages/feature-git/src/model/remote-shortcut-context"
import { usePullRequestWorkspaceKeyboard } from "../../packages/feature-git/src/ui/pr/usePullRequestWorkspaceKeyboard"
import { useIssueWorkspaceKeyboard } from "../../packages/feature-git/src/ui/issue/useIssueWorkspaceKeyboard"
import { useInboxWorkspaceKeyboard } from "../../packages/feature-git/src/ui/inbox/useInboxWorkspaceKeyboard"
import { inboxConversationKeyAction } from "../../packages/feature-git/src/model/inbox/conversation-navigation"

let tui: TestRendererSetup | undefined
const details = demoPullRequestDetails(DEMO_PULL_REQUESTS[0]!)
const received: unknown[] = []
type Phase = { focus: "list" | "preview"; tab: PullRequestPreviewTab }
let changePhase: (phase: Phase) => void

function PullRequestKeyboard({ phase }: { phase: Phase }) {
  usePullRequestWorkspaceKeyboard({
    active: true,
    blocked: false,
    focus: phase.focus,
    previewTab: phase.tab,
    hasSelection: true,
    details,
    previewItemIndex: 0,
    onWorkspaceAction: (action) => received.push(action),
    onPreviewMove: () => {},
    onCopySha: (sha) => received.push({ sha }),
    onCommentReact: () => received.push("react"),
    onCommentReply: () => received.push("reply"),
  })
  return <ShortcutText content="[V] Next [E] Description [Y] Copy" />
}
function PullRequestHarness() {
  const [phase, setPhase] = useState<Phase>({ focus: "list", tab: "overview" })
  changePhase = setPhase
  return (
    <ShortcutScope tool="git" context={pullRequestShortcutContext(phase.focus, phase.tab, true)}>
      <PullRequestKeyboard phase={phase} />
    </ShortcutScope>
  )
}
function IssueKeyboard({ phase }: { phase: Phase }) {
  const tab = phase.tab === "activity" ? "activity" : "overview"
  useIssueWorkspaceKeyboard({
    active: true,
    blocked: false,
    focus: phase.focus,
    hasSelection: true,
    previewTab: tab,
    commentCount: 1,
    onWorkspaceAction: (action) => received.push(action),
    onCommentMove: () => {},
    onCommentReact: () => received.push("react"),
    onCommentReply: () => received.push("reply"),
  })
  return <ShortcutText content="[E] Action" />
}
function IssueHarness() {
  const [phase, setPhase] = useState<Phase>({ focus: "preview", tab: "overview" })
  changePhase = setPhase
  return (
    <ShortcutScope
      tool="git"
      context={issueShortcutContext(
        phase.focus,
        phase.tab === "activity" ? "activity" : "overview",
        true,
      )}
    >
      <IssueKeyboard phase={phase} />
    </ShortcutScope>
  )
}
function InboxKeyboard({ phase }: { phase: Phase }) {
  const tab = phase.tab === "activity" ? "activity" : "overview"
  useInboxWorkspaceKeyboard({
    active: true,
    blocked: false,
    focus: phase.focus,
    shortcutContext: inboxShortcutContext(phase.focus, tab, true),
    itemCount: 1,
    onMove: () => {},
    onScroll: () => {},
    onFocus: () => {},
    onSection: () => {},
    onRefresh: () => {},
    onOpen: () => {},
    onRead: () => {},
    onSave: () => {},
    onDone: () => {},
    onUnsubscribe: () => {},
    onOpenPalette: () => {},
    onPreviewKey: (key) => {
      const action = inboxConversationKeyAction(key, tab)
      if (action) received.push(action)
      return Boolean(action)
    },
  })
  return <ShortcutText content="[E] Action" />
}
function InboxHarness() {
  const [phase, setPhase] = useState<Phase>({ focus: "preview", tab: "overview" })
  changePhase = setPhase
  return (
    <ShortcutScope
      tool="git"
      context={inboxShortcutContext(
        phase.focus,
        phase.tab === "activity" ? "activity" : "overview",
        true,
      )}
    >
      <InboxKeyboard phase={phase} />
    </ShortcutScope>
  )
}

async function press(key: string) {
  await act(async () => tui!.mockInput.pressKey(key))
  await tui!.renderOnce()
}
async function phase(focus: Phase["focus"], tab: Phase["tab"]) {
  await act(async () => changePhase({ focus, tab }))
  await tui!.renderOnce()
  received.length = 0
}
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  received.length = 0
  setToolShortcuts("git", getDefaultShortcuts("git"))
  setToolShortcuts("global", getDefaultShortcuts("global"))
})

test("PR approval, preview tabs, comment actions and commit SHA keep separate bindings", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { nextNestedTab: "F7" } }))
  setToolShortcuts(
    "git",
    validateShortcuts("git", {
      "pull-requests": { approve: ["F6"], copyNumber: ["F12"] },
      "pull-request-preview": { expandDescription: ["F8"] },
      "pull-request-activity": { reactToComment: ["F9"], replyToComment: ["F10"] },
      "pull-request-commits": { copyCommitSha: ["F11"] },
    }),
  )
  tui = await testRender(<PullRequestHarness />, { width: 100, height: 8 })
  await press("F6")
  expect(received).toEqual([{ type: "prepare-action", kind: "approve" }])
  await press("v")
  expect(received).toHaveLength(1)
  await phase("preview", "overview")
  expect(tui.captureCharFrame()).toContain("[F7] Next [F8] Description")
  await press("F6")
  expect(received).toHaveLength(0)
  await press("F7")
  await press("F8")
  expect(received).toEqual([{ type: "move-preview-tab", delta: 1 }, { type: "toggle-description" }])
  await phase("preview", "activity")
  await press("F9")
  await press("F10")
  expect(received).toEqual(["react", "reply"])
  await phase("preview", "commits")
  expect(tui.captureCharFrame()).toContain("[F11] Copy")
  await press("F12")
  await press("y")
  expect(received).toHaveLength(0)
  await press("F11")
  expect(received).toEqual([{ sha: details.commits[0]!.sha }])
})

test.each(["issue", "inbox"])(
  "%s description and comment reaction have independent bindings and hints",
  async (tool) => {
    setToolShortcuts(
      "git",
      validateShortcuts("git", {
        [`${tool}-preview`]: { expandDescription: ["F6"] },
        [`${tool}-activity`]: { reactToComment: ["F7"] },
      }),
    )
    tui = await testRender(tool === "issue" ? <IssueHarness /> : <InboxHarness />, {
      width: 100,
      height: 8,
    })
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("[F6] Action")
    await press("F6")
    expect(received).toEqual([
      tool === "issue" ? { type: "toggle-description" } : { type: "expand" },
    ])
    await phase("preview", "activity")
    expect(tui.captureCharFrame()).toContain("[F7] Action")
    await press("F6")
    await press("e")
    expect(received).toHaveLength(0)
    await press("F7")
    expect(received).toEqual([tool === "issue" ? "react" : { type: "reaction" }])
  },
)
