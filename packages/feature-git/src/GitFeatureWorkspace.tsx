import { useActiveKeyboard, withShortcutContext } from "@xupon/tuiminal-core/keyboard/react"
import { useRenderer } from "@opentui/react"
import { shortcutMatches } from "@xupon/tuiminal-core/keyboard/bindings"
import { useState } from "react"
import { ownsKeyboardFocus } from "@xupon/tuiminal-core/keyboard/scope"
import { LAYOUT } from "@xupon/tuiminal-core/settings/theme"
import { WorkspaceRepaintBoundary } from "@xupon/tuiminal-core/ui/workspace-repaint"
import { GitNavigationHeader } from "./ui/GitNavigationHeader"
import { GitNavigationProvider, useGitHubNavigationIdentity } from "./ui/GitNavigationContext"
import { GitCompareWorkspace } from "./GitCompareWorkspace"
import { GitBaseWorkspace } from "./GitWorkspace"
import { useLocalGitTargetRoot } from "./hooks/use-local-git-target-root"
import { InboxWorkspace } from "./InboxWorkspace"
import { IssuesWorkspace } from "./IssuesWorkspace"
import { gitKeyboardScope } from "./keyboard"
import { DEFAULT_GIT_WORKSPACE_TAB, type GitWorkspaceTab } from "./model/workspace"
import { PullRequestsWorkspace } from "./PullRequestsWorkspace"
import { setSelectedLocalGitRoot } from "./services/local-target-selection"
import { GitTutorialDemo } from "./tutorial/GitTutorialDemo"
import { useGitBrowser } from "./ui/browser/useGitBrowser"

type GitLocalMode = "diffs" | "compare"

function MountedGitWorkspace({
  mounted,
  selected,
  children,
}: {
  mounted: boolean
  selected: boolean
  children: React.ReactNode
}) {
  if (!mounted) return null
  // Native renderables clamp zero-height boxes to one row; hide retained tabs explicitly.
  return (
    <box
      visible={selected}
      style={{
        height: "100%",
        flexGrow: 1,
        overflow: "hidden",
      }}
    >
      <WorkspaceRepaintBoundary transitionKey="git-tab" visible={selected}>
        {children}
      </WorkspaceRepaintBoundary>
    </box>
  )
}

function GitViewerView({
  active,
  tutorialMode = false,
  tutorialTargetId = null,
  configurationRevision = 0,
  localConfigurationRevision = 0,
  onOpenLocalConfiguration,
}: {
  active: boolean
  tutorialMode?: boolean
  tutorialTargetId?: string | null
  configurationRevision?: number
  localConfigurationRevision?: number
  onOpenLocalConfiguration?: (() => void) | undefined
}) {
  if (tutorialMode) return <GitTutorialDemo activeTargetId={tutorialTargetId} />
  return (
    <GitNavigationProvider>
      <GitInteractiveWorkspace
        active={active}
        configurationRevision={configurationRevision}
        localConfigurationRevision={localConfigurationRevision}
        onOpenLocalConfiguration={onOpenLocalConfiguration}
      />
    </GitNavigationProvider>
  )
}

function GitInteractiveWorkspace({
  active,
  configurationRevision,
  localConfigurationRevision,
  onOpenLocalConfiguration,
}: {
  active: boolean
  configurationRevision: number
  localConfigurationRevision: number
  onOpenLocalConfiguration?: (() => void) | undefined
}) {
  const renderer = useRenderer()
  const [activeTab, setActiveTab] = useState<GitWorkspaceTab>(DEFAULT_GIT_WORKSPACE_TAB)
  const [pullRequestsMounted, setPullRequestsMounted] = useState(false)
  const [issuesMounted, setIssuesMounted] = useState(false)
  const [inboxMounted, setInboxMounted] = useState(false)
  const [compareMounted, setCompareMounted] = useState(false)
  const [localMode, setLocalMode] = useState<GitLocalMode>("diffs")
  const [baseRefreshRequest, setBaseRefreshRequest] = useState(0)
  const localTargetRoot = useLocalGitTargetRoot()
  const browser = useGitBrowser()
  const workspaceActive = active && !browser.modalOpen
  const identity = useGitHubNavigationIdentity(activeTab, configurationRevision)

  const selectTab = (tab: GitWorkspaceTab) => {
    if (tab === "pr") setPullRequestsMounted(true)
    if (tab === "issues") setIssuesMounted(true)
    if (tab === "inbox") setInboxMounted(true)
    setActiveTab(tab)
  }

  const toggleLocalMode = () => {
    setCompareMounted(true)
    setLocalMode((current) => (current === "diffs" ? "compare" : "diffs"))
  }

  useActiveKeyboard((key) => {
    if (!workspaceActive || key.defaultPrevented) return
    const focusedId = renderer.currentFocusedRenderable?.id ?? ""
    if (
      ownsKeyboardFocus(gitKeyboardScope, focusedId) ||
      focusedId.startsWith("git-partial-stage-")
    )
      return
    if (activeTab === "base" && shortcutMatches("git", "workspace", "toggleCompare", key)) {
      key.preventDefault()
      key.stopPropagation()
      toggleLocalMode()
      return
    }
    const tab = (
      [
        ["showDiffs", "base"],
        ["showPullRequests", "pr"],
        ["showIssues", "issues"],
        ["showInbox", "inbox"],
      ] as const
    ).find(([action]) => shortcutMatches("git", "workspace", action, key))?.[1]
    if (!tab) return
    key.preventDefault()
    key.stopPropagation()
    selectTab(tab)
  }, workspaceActive)

  return (
    <box id="git-workspace" style={{ flexGrow: 1, backgroundColor: LAYOUT.workspaceBackground }}>
      <GitNavigationHeader
        localRoot={localTargetRoot}
        identity={identity}
        selected={activeTab}
        localMode={localMode}
        onSelect={selectTab}
        onToggleMode={() => {
          if (activeTab === "base") toggleLocalMode()
          else selectTab("base")
        }}
      />
      <MountedGitWorkspace mounted selected={activeTab === "base" && localMode === "diffs"}>
        <GitBaseWorkspace
          active={workspaceActive && activeTab === "base" && localMode === "diffs"}
          refreshRequest={baseRefreshRequest + localConfigurationRevision}
          targetDirectory={localTargetRoot}
          onOpenLocalConfiguration={onOpenLocalConfiguration}
          onNavigate={(target) => {
            if (target === "compare") toggleLocalMode()
            else selectTab(target)
          }}
          onProjectChanged={setSelectedLocalGitRoot}
        />
      </MountedGitWorkspace>
      <MountedGitWorkspace
        mounted={compareMounted}
        selected={activeTab === "base" && localMode === "compare"}
      >
        <GitCompareWorkspace
          active={workspaceActive && activeTab === "base" && localMode === "compare"}
          targetDirectory={localTargetRoot}
          onOpenLocalConfiguration={onOpenLocalConfiguration}
          onExit={() => setLocalMode("diffs")}
        />
      </MountedGitWorkspace>
      <MountedGitWorkspace mounted={pullRequestsMounted} selected={activeTab === "pr"}>
        <PullRequestsWorkspace
          active={workspaceActive && activeTab === "pr"}
          configurationRevision={configurationRevision}
          onOpenBrowser={browser.open}
          onLocalCheckout={() => setBaseRefreshRequest((current) => current + 1)}
          onSelectTab={selectTab}
        />
      </MountedGitWorkspace>
      <MountedGitWorkspace mounted={issuesMounted} selected={activeTab === "issues"}>
        <IssuesWorkspace
          active={workspaceActive && activeTab === "issues"}
          configurationRevision={configurationRevision}
          onOpenBrowser={browser.open}
          onLocalCheckout={() => setBaseRefreshRequest((current) => current + 1)}
          onSelectTab={selectTab}
        />
      </MountedGitWorkspace>
      <MountedGitWorkspace mounted={inboxMounted} selected={activeTab === "inbox"}>
        <InboxWorkspace
          active={workspaceActive && activeTab === "inbox"}
          configurationRevision={configurationRevision}
          onOpenBrowser={browser.open}
          onSelectTab={selectTab}
        />
      </MountedGitWorkspace>
      {browser.modal}
    </box>
  )
}

export const GitViewer = withShortcutContext("git", "workspace", GitViewerView, "git-workspace")
