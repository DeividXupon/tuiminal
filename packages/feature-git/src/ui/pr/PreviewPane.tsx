import { pullRequestShortcutContext } from "../../model/remote-shortcut-context"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { DirectionalButton } from "@xupon/tuiminal-core/ui/DirectionalButton"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import { PlasmaLoadingOverlay } from "@xupon/tuiminal-core/ui/PlasmaLoadingOverlay"
import { pullRequestActivity } from "../../model/pr/activity"
import { nextPullRequestDetailConnection } from "../../model/pr/detail-pagination"
import { adjacentPreviewTab, PULL_REQUEST_PREVIEW_TABS } from "../../model/pr/navigation"
import type {
  PullRequestComment,
  PullRequestPreviewTab,
  PullRequestSummary,
} from "../../model/pr/types"
import type { PullRequestWorkflowRun } from "../../model/pr/workflows"
import { useActivitySelection } from "../shared/useActivitySelection"
import { usePreviewPagination } from "../shared/usePreviewPagination"
import { usePreviewScroll } from "../shared/usePreviewScroll"
import { PreviewTabContent } from "./PreviewTabContent"
import type { PullRequestDetailsState } from "./usePullRequestDetails"
import { usePreviewViewport } from "./usePreviewViewport"

const TAB_LABELS: Record<PullRequestPreviewTab, string> = {
  overview: "VISÃO GERAL",
  checks: "CHECKS",
  activity: "ATIVIDADE",
  commits: "COMMITS",
  files: "ARQUIVOS",
}

const STATE_LABELS: Record<PullRequestSummary["state"], string> = {
  open: "ABERTO",
  draft: "RASCUNHO",
  merged: "MESCLADO",
  closed: "FECHADO",
}

function DetailsState({
  state,
  tab,
  width,
  descriptionExpanded,
  selectedItemIndex,
  onToggleDescription,
  onCopySha,
  onSelectItem,
  workflows,
  workflowError,
  onOpenWorkflow,
  onReactComment,
  onReplyComment,
}: {
  state: PullRequestDetailsState
  tab: PullRequestPreviewTab
  width: number
  descriptionExpanded: boolean
  selectedItemIndex: number
  onToggleDescription: () => void
  onCopySha: (sha: string) => void
  onSelectItem: (index: number) => void
  workflows: PullRequestWorkflowRun[]
  workflowError: string
  onOpenWorkflow: (runId: number) => void
  onReactComment: (comment: PullRequestComment) => void
  onReplyComment: (comment: PullRequestComment) => void
}) {
  if (state.status === "loading") {
    return <text content={translateUi("CARREGANDO DETALHES…")} style={{ fg: COLORS.muted }} />
  }
  if (state.status === "not-found") {
    return <text content={translateUi("O PR não foi encontrado.")} style={{ fg: COLORS.warning }} />
  }
  if (state.status === "error") {
    return (
      <text content={`${translateUi("ERRO")}: ${state.message}`} style={{ fg: COLORS.danger }} />
    )
  }
  if (state.status !== "ready") return null
  return (
    <PreviewTabContent
      tab={tab}
      details={state.details}
      width={width}
      descriptionExpanded={descriptionExpanded}
      selectedItemIndex={selectedItemIndex}
      onToggleDescription={onToggleDescription}
      onCopySha={onCopySha}
      onSelectItem={onSelectItem}
      workflows={workflows}
      workflowError={workflowError}
      onOpenWorkflow={onOpenWorkflow}
      onReactComment={onReactComment}
      onReplyComment={onReplyComment}
    />
  )
}

function previewSelectionId(tab: PullRequestPreviewTab, index: number, ready: boolean) {
  if (!ready) return null
  if (tab === "activity" || tab === "commits" || tab === "files") return `git-pr-${tab}-${index}`
  return null
}

export function PreviewPane({
  item,
  details,
  activeTab,
  focused,
  width,
  scrollOffset,
  descriptionExpanded,
  selectedItemIndex,
  onTabChange,
  onToggleDescription,
  onCopySha,
  onSelectItem,
  onOpenBrowser,
  onCopyUrl,
  onCopyNumber,
  onOpenDiff,
  watching,
  onToggleWatch,
  loadingMore,
  onLoadMore,
  workflows,
  workflowError,
  onOpenWorkflow,
  onReactComment,
  onReplyComment,
}: {
  item: PullRequestSummary | null
  details: PullRequestDetailsState
  activeTab: PullRequestPreviewTab
  focused: boolean
  width: number
  scrollOffset: number
  descriptionExpanded: boolean
  selectedItemIndex: number
  onTabChange: (tab: PullRequestPreviewTab) => void
  onToggleDescription: () => void
  onCopySha: (sha: string) => void
  onSelectItem: (index: number) => void
  onOpenBrowser: () => void
  onCopyUrl: () => void
  onCopyNumber: () => void
  onOpenDiff: () => void
  watching: boolean
  onToggleWatch: () => void
  loadingMore: boolean
  onLoadMore: () => void
  workflows: PullRequestWorkflowRun[]
  workflowError: string
  onOpenWorkflow: (runId: number) => void
  onReactComment: (comment: PullRequestComment) => void
  onReplyComment: (comment: PullRequestComment) => void
}) {
  const shortcutContext = pullRequestShortcutContext(
    focused ? "preview" : "list",
    activeTab,
    details.status === "ready" && pullRequestActivity(details.details).length > 0,
  )
  const { scrollRef, attachScroll, contentWidth } = usePreviewViewport()
  useActivitySelection(
    scrollRef,
    previewSelectionId(activeTab, selectedItemIndex, details.status === "ready"),
    item?.identity.nodeId,
  )
  usePreviewScroll(scrollRef, scrollOffset, `${item?.identity.nodeId}:${activeTab}`)
  const connection =
    details.status === "ready" ? nextPullRequestDetailConnection(details.details, activeTab) : null
  const pageKey =
    details.status === "ready" && connection
      ? JSON.stringify([
          item?.identity.nodeId,
          activeTab,
          connection,
          details.details.pages[connection].endCursor,
        ])
      : null
  const itemCount =
    details.status === "ready"
      ? activeTab === "activity"
        ? pullRequestActivity(details.details).length
        : activeTab === "commits" || activeTab === "files"
          ? details.details[activeTab].length
          : 0
      : 0
  usePreviewPagination({
    scroll: scrollRef,
    pageKey,
    enabled: focused,
    loading: loadingMore,
    selectedIndex: selectedItemIndex,
    itemCount,
    onLoadMore,
  })
  if (!item) {
    return <text content={translateUi("Nenhum PR nesta seção.")} style={{ fg: COLORS.muted }} />
  }
  const identity = `${item.identity.owner}/${item.identity.repository} #${item.identity.number}`
  return (
    <box
      style={{
        position: "relative",
        flexGrow: 1,
        minHeight: 0,
        width: "100%",
        flexDirection: "column",
        backgroundColor: COLORS.panel,
      }}
    >
      <text
        content={identity}
        style={{
          width: "100%",
          flexShrink: 0,
          wrapMode: "word",
          fg: focused ? COLORS.git : COLORS.text,
        }}
      />
      <scrollbox
        id="git-pr-preview-scroll"
        key={`${item.identity.nodeId}:${activeTab}`}
        ref={attachScroll}
        scrollY
        scrollX={false}
        viewportCulling
        style={{ flexGrow: 1, minHeight: 0, width: "100%" }}
      >
        <box style={{ width: contentWidth ?? "100%", flexShrink: 0 }}>
          <text
            id="git-pr-preview-title"
            content={item.title}
            style={{ width: "100%", flexShrink: 0, wrapMode: "word", fg: COLORS.text }}
          />
          <text
            id="git-pr-preview-metadata"
            content={`${translateUi(STATE_LABELS[item.state])} · ${item.baseBranch} ← ${item.headBranch} · ${item.headSha.slice(0, 10)}`}
            style={{ width: "100%", flexShrink: 0, wrapMode: "word", fg: COLORS.muted }}
          />
          <box style={{ width: "100%", flexShrink: 0, flexDirection: "row", flexWrap: "wrap" }}>
            {focused ? (
              <DirectionalButton
                id="git-pr-preview-tab-previous"
                direction={-1}
                level="nested"
                accent={COLORS.git}
                onPress={() => onTabChange(adjacentPreviewTab(activeTab, -1))}
              />
            ) : null}
            {PULL_REQUEST_PREVIEW_TABS.map((tab) => (
              <InlineButton
                key={tab}
                id={`git-pr-preview-tab-${tab}`}
                label={TAB_LABELS[tab]}
                active={tab === activeTab}
                accent={COLORS.git}
                onPress={() => onTabChange(tab)}
              />
            ))}
            {focused ? (
              <DirectionalButton
                id="git-pr-preview-tab-next"
                direction={1}
                level="nested"
                accent={COLORS.git}
                onPress={() => onTabChange(adjacentPreviewTab(activeTab, 1))}
              />
            ) : null}
          </box>
          <box style={{ width: "100%", flexShrink: 0, flexDirection: "row", flexWrap: "wrap" }}>
            <InlineButton
              id="git-pr-open-browser"
              label={translateUi("[O] Abrir")}
              accent={COLORS.git}
              onPress={onOpenBrowser}
            />
            <InlineButton
              id="git-pr-copy-number"
              shortcutRef={{ tool: "git", context: shortcutContext, action: "copyNumber" }}
              label={translateUi("[Y] Copiar nº").replace(/^\[[^\]]+\]\s*/u, "")}
              accent={COLORS.git}
              onPress={onCopyNumber}
            />
            <InlineButton
              id="git-pr-copy-url"
              shortcutRef={{ tool: "git", context: shortcutContext, action: "copyUrl" }}
              label={translateUi("[Shift+Y] URL").replace(/^\[[^\]]+\]\s*/u, "")}
              accent={COLORS.git}
              onPress={onCopyUrl}
            />
            <InlineButton
              id="git-pr-open-diff"
              label={translateUi("[D] Diff")}
              accent={COLORS.git}
              onPress={onOpenDiff}
            />
            <InlineButton
              id="git-pr-toggle-watch"
              label={translateUi(watching ? "[W] Parar CI" : "[W] Acompanhar CI")}
              accent={COLORS.git}
              active={watching}
              onPress={onToggleWatch}
            />
          </box>
          <DetailsState
            state={details}
            tab={activeTab}
            width={width}
            descriptionExpanded={descriptionExpanded}
            selectedItemIndex={selectedItemIndex}
            onToggleDescription={onToggleDescription}
            onCopySha={onCopySha}
            onSelectItem={onSelectItem}
            workflows={workflows}
            workflowError={workflowError}
            onOpenWorkflow={onOpenWorkflow}
            onReactComment={onReactComment}
            onReplyComment={onReplyComment}
          />
          {loadingMore ? (
            <text content={translateUi("CARREGANDO DETALHES…")} style={{ fg: COLORS.muted }} />
          ) : null}
        </box>
      </scrollbox>
      <PlasmaLoadingOverlay
        active={details.status === "loading"}
        label="CARREGANDO DETALHES…"
        accent={COLORS.git}
      />
    </box>
  )
}
