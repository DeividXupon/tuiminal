import { DEFAULT_REMOTE_PREVIEW } from "./model/remote-config"
import { issueShortcutContext } from "./model/remote-shortcut-context"
import { ShortcutScope, withShortcutContext } from "@xupon/tuiminal-core/keyboard/react"
import { useWorkspaceRepaint } from "@xupon/tuiminal-core/ui/workspace-repaint"
import { useRenderer, useTerminalDimensions } from "@opentui/react"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import { useCallback, useEffect, useState } from "react"
import { defaultCreateRepository } from "./model/create-item"
import { sortedIssueComments } from "./model/issue/activity"
import {
  adjacentIssuePreviewTab,
  type IssueFocus,
  type IssueWorkspaceAction,
  moveIssueIndex,
  resolveIssueLayout,
} from "./model/issue/navigation"
import { issueIdentityKey } from "./model/issue/query"
import type { IssuePreviewTab } from "./model/issue/types"
import { remoteDashboardHasNextPage } from "./model/remote-pagination"
import type { GitWorkspaceTab } from "./model/workspace"
import { defaultGitBrowserOpener, type GitBrowserOpener } from "./ui/browser/useGitBrowser"
import { IssueDashboardView } from "./ui/issue/IssueDashboardView"
import { issueDashboardPresentation } from "./ui/issue/presentation"
import { useIssueActions } from "./ui/issue/useIssueActions"
import { useIssueConfiguration } from "./ui/issue/useIssueConfiguration"
import { useIssueDashboard } from "./ui/issue/useIssueDashboard"
import { useIssueDetails } from "./ui/issue/useIssueDetails"
import { useIssueNotifications } from "./ui/issue/useIssueNotifications"
import { useIssuePalette } from "./ui/issue/useIssuePalette"
import { useIssueWorkspaceKeyboard } from "./ui/issue/useIssueWorkspaceKeyboard"
import {
  issueDashboardAuth,
  issueDashboardProfileTarget,
  openIssueWithNotice,
} from "./ui/issue/workspace-helpers"
import { remoteDashboardPanes } from "./ui/shared/remote-preview-layout"
import { useGitForegroundRefresh } from "./ui/shared/useGitForegroundRefresh"
import { useGitHubCreation } from "./ui/shared/useGitHubCreation"
import { useAutoPage } from "./ui/useAutoPagination"

function IssuesWorkspaceShortcuts({
  active,
  configurationRevision = 0,
  onLocalCheckout = () => undefined,
  onOpenBrowser = defaultGitBrowserOpener,
  onSelectTab,
}: {
  active: boolean
  configurationRevision?: number
  onLocalCheckout?: () => void
  onOpenBrowser?: GitBrowserOpener
  onSelectTab?: ((tab: GitWorkspaceTab) => void) | undefined
}) {
  const renderer = useRenderer()
  const terminal = useTerminalDimensions()
  const [sectionIndex, setSectionIndex] = useState(0)
  const [requestedSectionId, setRequestedSectionId] = useState("created")
  const [queryOverride, setQueryOverride] = useState<string | null>(null)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [selectedIdentity, setSelectedIdentity] = useState<string | null>(null)
  const [focus, setFocus] = useState<IssueFocus>("list")
  const [previewTab, setPreviewTab] = useState<IssuePreviewTab>("overview")
  const [previewOffsets, setPreviewOffsets] = useState<Record<IssuePreviewTab, number>>({
    overview: 0,
    activity: 0,
  })
  const [descriptionExpanded, setDescriptionExpanded] = useState(false)
  const [selectedCommentIndex, setSelectedCommentIndex] = useState(0)
  const [notice, setNotice] = useState("")
  const [sectionCounts, setSectionCounts] = useState<Record<string, number | null>>({})
  const dashboardFlow = useIssueDashboard(
    active,
    requestedSectionId,
    queryOverride,
    configurationRevision,
  )
  const {
    state: dashboard,
    refresh,
    refreshActive,
    loadMore,
    loadingMore,
    refreshing,
  } = dashboardFlow
  const basePresentation = issueDashboardPresentation(dashboard, sectionIndex)
  const queryPresentation = queryOverride
    ? { ...basePresentation, section: { ...basePresentation.section, query: queryOverride } }
    : basePresentation
  const presentation = {
    ...queryPresentation,
    counts: { ...queryPresentation.counts, ...sectionCounts },
  }
  const identityIndex = selectedIdentity
    ? presentation.items.findIndex((item) => issueIdentityKey(item.identity) === selectedIdentity)
    : -1
  const resolvedSelectedIndex = identityIndex >= 0 ? identityIndex : selectedIndex
  const selected = presentation.items[resolvedSelectedIndex] ?? null
  const {
    state: details,
    loadMore: loadMoreDetails,
    loadingMore: loadingMoreDetails,
    reload: reloadDetails,
    refreshQuietly: refreshDetailsQuietly,
  } = useIssueDetails(active && presentation.showDashboard, selected)
  useGitForegroundRefresh({
    active,
    sectionKey: `${requestedSectionId}:${queryOverride ?? ""}`,
    dashboard,
    refreshList: refreshActive,
    refreshDetails: refreshDetailsQuietly,
  })
  const profileTarget = issueDashboardProfileTarget(dashboard)
  const configuration = useIssueConfiguration({
    target: profileTarget,
    currentSection: presentation.section,
    refresh: () => void refresh(),
    applyQuery: setQueryOverride,
    clearQuery: () => setQueryOverride(null),
    setNotice,
  })
  const issueActions = useIssueActions({
    item: selected,
    details: details.status === "ready" ? details.details : null,
    auth: issueDashboardAuth(dashboard),
    profileRoot: profileTarget?.root ?? null,
    onNotice: setNotice,
    onRefresh: () => {
      void refresh()
      void reloadDetails()
    },
    onLocalCheckout,
  })
  const creation = useGitHubCreation({
    kind: "issue",
    auth: issueDashboardAuth(dashboard),
    defaultRepository: defaultCreateRepository(
      selected?.identity ?? null,
      profileTarget?.profile.repositories ?? [],
    ),
    onNotice: setNotice,
    onRefresh: () => void refresh(),
  })
  const comments =
    details.status === "ready"
      ? sortedIssueComments(details.details.comments, details.details.identity)
      : []
  const selectedComment = comments[selectedCommentIndex] ?? null
  const layout = resolveIssueLayout(terminal.width, terminal.height)
  const previewSettings = dashboard.status === "ready" ? dashboard.preview : DEFAULT_REMOTE_PREVIEW
  const panes = remoteDashboardPanes(layout, terminal.width, previewSettings, focus)
  useWorkspaceRepaint(JSON.stringify([panes, previewTab, dashboard.status]))
  const modalOpen = configuration.modalOpen || issueActions.modalOpen || creation.open
  useIssueNotifications(notice, dashboard, details)

  const selectSection = useCallback(
    (index: number) => {
      setSectionIndex(index)
      const requested = presentation.sections[index]
      if (requested) setRequestedSectionId(requested.id)
      setQueryOverride(null)
      setSelectedIndex(0)
      setSelectedIdentity(null)
      setFocus("list")
    },
    [presentation.sections],
  )

  const selectRow = (index: number) => {
    setSelectedIndex(index)
    const item = presentation.items[index]
    const nextIdentity = item ? issueIdentityKey(item.identity) : null
    if (nextIdentity !== selectedIdentity) {
      setDescriptionExpanded(false)
      setSelectedCommentIndex(0)
      setPreviewOffsets({ overview: 0, activity: 0 })
    }
    setSelectedIdentity(nextIdentity)
  }

  useEffect(() => {
    if (!presentation.items.length) {
      setSelectedIndex(0)
      setSelectedIdentity(null)
      return
    }
    if (selectedIdentity && identityIndex < 0) {
      setNotice(translateUi("A issue selecionada saiu desta seção após a atualização."))
      setDescriptionExpanded(false)
      setSelectedCommentIndex(0)
      setPreviewOffsets({ overview: 0, activity: 0 })
    }
    const nextIndex = Math.min(resolvedSelectedIndex, presentation.items.length - 1)
    const next = presentation.items[nextIndex]
    setSelectedIndex(nextIndex)
    setSelectedIdentity(next ? issueIdentityKey(next.identity) : null)
  }, [identityIndex, presentation.items, resolvedSelectedIndex, selectedIdentity])

  useEffect(() => {
    if (dashboard.status !== "ready" || queryOverride) return
    setSectionCounts((current) => ({
      ...current,
      [dashboard.section.id]: dashboard.totalCount ?? dashboard.loadedCount,
    }))
  }, [dashboard, queryOverride])

  const hasNextPage = remoteDashboardHasNextPage(dashboard)
  useAutoPage(resolvedSelectedIndex, presentation.items.length, hasNextPage, loadingMore, loadMore)

  const copy = (value: string, success: string) => {
    const copied = renderer.copyToClipboardOSC52(value)
    setNotice(copied ? success : translateUi("O terminal não aceitou a cópia OSC52."))
  }
  const readAction = (action: IssueWorkspaceAction) => {
    if (!selected) return false
    if (action.type === "copy-url")
      copy(selected.identity.url, translateUi("URL da issue copiada."))
    else if (action.type === "copy-number")
      copy(String(selected.identity.number), translateUi("Número da issue copiado."))
    else if (action.type === "open-browser")
      openIssueWithNotice(selected.identity, setNotice, onOpenBrowser)
    else return false
    return true
  }

  const handleAction = (action: IssueWorkspaceAction) => {
    if (readAction(action)) return
    switch (action.type) {
      case "create-issue":
        creation.openModal()
        break
      case "move-section":
        selectSection(
          (sectionIndex + action.delta + presentation.sections.length) %
            presentation.sections.length,
        )
        break
      case "move-row":
        selectRow(moveIssueIndex(resolvedSelectedIndex, presentation.items.length, action.delta))
        break
      case "select-edge":
        selectRow(action.target === "first" ? 0 : Math.max(0, presentation.items.length - 1))
        break
      case "focus":
        setFocus(action.target)
        break
      case "move-preview-tab":
        setPreviewTab((current) => adjacentIssuePreviewTab(current, action.delta))
        break
      case "scroll-preview":
        setPreviewOffsets((current) => ({
          ...current,
          // This is a relative keyboard counter; the viewport clamps the actual position.
          [previewTab]: current[previewTab] + action.delta,
        }))
        break
      case "toggle-description":
        setDescriptionExpanded((current) => !current)
        break
      case "edit-query":
        configuration.openQuery()
        break
      case "refresh":
        void refresh()
        void refreshDetailsQuietly()
        break
      case "open-action-menu":
        palette.openPalette()
        break
      case "prepare-action":
        issueActions.openAction(action.kind)
        break
    }
  }

  const palette = useIssuePalette({
    active: active && !modalOpen,
    focus,
    hasSelection: Boolean(selected),
    previewTab,
    selectedComment,
    creation,
    actions: issueActions,
    onSelectTab,
    dispatch: handleAction,
  })
  useIssueWorkspaceKeyboard({
    active,
    blocked:
      modalOpen ||
      palette.open ||
      dashboard.status === "requirements" ||
      dashboard.status === "authentication",
    focus,
    hasSelection: Boolean(selected),
    previewTab,
    commentCount: comments.length,
    onCommentMove: (delta) =>
      setSelectedCommentIndex((current) => moveIssueIndex(current, comments.length, delta)),
    onCommentReact: palette.reactToComment,
    onCommentReply: palette.replyToComment,
    onWorkspaceAction: handleAction,
  })

  return (
    <ShortcutScope
      tool="git"
      context={issueShortcutContext(focus, previewTab, comments.length > 0)}
      active={active}
      rootId="git-issue-dashboard"
    >
      <IssueDashboardView
        active={active}
        paginationActive={active && !modalOpen && !palette.open}
        terminalWidth={terminal.width}
        dashboard={dashboard}
        presentation={presentation}
        panes={panes}
        focus={focus}
        selectedIndex={resolvedSelectedIndex}
        previewTab={previewTab}
        details={details}
        previewScrollOffset={previewOffsets[previewTab]}
        descriptionExpanded={descriptionExpanded}
        selectedCommentIndex={selectedCommentIndex}
        loadingMoreDetails={loadingMoreDetails}
        loadingMore={loadingMore}
        refreshing={refreshing}
        onSelectRow={(index) => {
          selectRow(index)
          setFocus(previewSettings.open ? "list" : "preview")
        }}
        onPreviewTab={(tab) => {
          setPreviewTab(tab)
          setFocus("preview")
        }}
        onToggleDescription={() => setDescriptionExpanded((current) => !current)}
        onOpenBrowser={() => handleAction({ type: "open-browser" })}
        onCopyUrl={() => handleAction({ type: "copy-url" })}
        onCopyNumber={() => handleAction({ type: "copy-number" })}
        onOpenActions={palette.openPalette}
        boxOverlay={palette.boxOverlay}
        onCreate={creation.openModal}
        canCreate={creation.available}
        onSelectComment={(index) => {
          setSelectedCommentIndex(index)
          setFocus("preview")
        }}
        onReactComment={(comment) => issueActions.openCommentAction("reaction", comment)}
        onReplyComment={(comment) => issueActions.openCommentAction("reply", comment)}
        onLoadMoreDetails={() => void loadMoreDetails()}
        onSelectSection={selectSection}
        onEditQuery={configuration.openQuery}
        onRetry={() => void refresh()}
      />
      {configuration.modals}
      {issueActions.modals}
      {palette.palette}
      {palette.boxFocusNode}
      {creation.modal}
    </ShortcutScope>
  )
}

export const IssuesWorkspace = withShortcutContext(
  "git",
  "issues",
  IssuesWorkspaceShortcuts,
  "git-issue-dashboard",
)
