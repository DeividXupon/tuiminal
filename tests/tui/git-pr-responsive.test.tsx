import "./setup"
import { afterEach, expect, test } from "bun:test"
import type { ScrollBoxRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { useTerminalDimensions } from "@opentui/react"
import { testRender } from "@opentui/react/test-utils"
import { act, useState } from "react"
import { LANGUAGE_OPTIONS } from "../../packages/core/src/i18n/index"
import {
  COLORS,
  focusedPanelBorder,
  getUiSettings,
  updateUiSettings,
} from "../../packages/core/src/settings/theme"
import { GitViewer } from "../../packages/feature-git/src/GitFeatureWorkspace"
import { demoPullRequestDetails } from "../../packages/feature-git/src/model/pr/detail-fixtures"
import { DEMO_PULL_REQUESTS } from "../../packages/feature-git/src/model/pr/fixtures"
import type { PullRequestPreviewTab } from "../../packages/feature-git/src/model/pr/types"
import { PreviewPane } from "../../packages/feature-git/src/ui/pr/PreviewPane"

const settings = getUiSettings()
const demoMode = process.env.TUIMINAL_GIT_PR_DEMO
let tui: TestRendererSetup | undefined
const noop = () => undefined
const sample = DEMO_PULL_REQUESTS[0]
if (!sample) throw new Error("Missing PR fixture")
const item = {
  ...sample,
  identity: { ...sample.identity, repository: "public-website-server" },
  title: "fix(web): alinhar página 404 ao site público",
  baseBranch: "production",
  headBranch: "feature/public-404-refresh",
}
const details = demoPullRequestDetails(item)

afterEach(() => {
  act(() => tui?.renderer.destroy())
  tui = undefined
  updateUiSettings(settings)
  if (demoMode === undefined) delete process.env.TUIMINAL_GIT_PR_DEMO
  else process.env.TUIMINAL_GIT_PR_DEMO = demoMode
})

function node(id: string) {
  const target = tui?.renderer.root.findDescendantById(id)
  if (!target) throw new Error(`Missing ${id}:\n${tui?.captureCharFrame()}`)
  return target
}

async function click(id: string) {
  const target = node(id)
  await act(async () => tui?.mockMouse.click(target.screenX + 1, target.screenY))
  await tui?.renderOnce()
}

async function renderPreview() {
  await act(async () => tui?.renderOnce())
  await tui?.renderOnce()
}

function PreviewHarness({ onCopyNumber }: { onCopyNumber: () => void }) {
  const { width } = useTerminalDimensions()
  const [tab, setTab] = useState<PullRequestPreviewTab>("overview")
  return (
    <box style={{ ...focusedPanelBorder(true, COLORS.git), flexGrow: 1, paddingX: 1 }}>
      <PreviewPane
        item={item}
        details={{ status: "ready", details, fromCache: false }}
        activeTab={tab}
        focused
        width={width - 2}
        scrollOffset={0}
        descriptionExpanded={false}
        selectedItemIndex={0}
        onTabChange={setTab}
        onToggleDescription={noop}
        onCopySha={noop}
        onSelectItem={noop}
        onOpenBrowser={noop}
        onCopyUrl={noop}
        onCopyNumber={onCopyNumber}
        onOpenDiff={noop}
        watching={false}
        onToggleWatch={noop}
        loadingMore={false}
        onLoadMore={noop}
        workflows={[]}
        workflowError=""
        onOpenWorkflow={noop}
        onReactComment={noop}
        onReplyComment={noop}
      />
    </box>
  )
}

test("PR metadata stays complete when a short focused pane needs a scrollbar", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<PreviewHarness onCopyNumber={noop} />, { width: 64, height: 16 })
  for (const width of [64, 40, 64]) {
    act(() => tui?.resize(width, 16))
    await renderPreview()
    const scroll = node("git-pr-preview-scroll") as ScrollBoxRenderable
    expect(scroll.scrollHeight).toBeGreaterThan(scroll.viewport.height)
    const metadata = node("git-pr-preview-metadata") as import("@opentui/core").TextRenderable
    expect(metadata.width).toBeLessThanOrEqual(scroll.viewport.width)
    const text = tui
      .captureCharFrame()
      .split("\n")
      .slice(metadata.screenY, metadata.screenY + metadata.height)
      .map((row) =>
        Array.from(row)
          .slice(metadata.screenX, metadata.screenX + metadata.width)
          .join(""),
      )
      .join("")
      .replace(/\s+/gu, "")
    expect(text).toBe(metadata.plainText.replace(/\s+/gu, ""))
  }
})

for (const language of LANGUAGE_OPTIONS.map((option) => option.id)) {
  test(`${language} PR header wraps all information and mouse controls inside the pane`, async () => {
    updateUiSettings({ language })
    let copies = 0
    tui = await testRender(<PreviewHarness onCopyNumber={() => copies++} />, {
      width: 100,
      height: 40,
    })
    for (const width of [100, 60, 40, 100]) {
      act(() => tui?.resize(width, 40))
      await renderPreview()
      const frame = tui.captureCharFrame().replace(/[\s│]/gu, "")
      for (const value of [
        `${item.identity.owner}/${item.identity.repository} #${item.identity.number}`,
        item.title,
        item.baseBranch,
        item.headBranch,
        item.headSha.slice(0, 10),
      ]) {
        expect(frame).toContain(value.replace(/\s+/gu, ""))
      }
      const scroll = node("git-pr-preview-scroll") as ScrollBoxRenderable
      expect(scroll.scrollWidth).toBe(scroll.viewport.width)
      for (const id of [
        "tab-previous",
        "tab-overview",
        "tab-checks",
        "tab-activity",
        "tab-commits",
        "tab-files",
        "tab-next",
      ]
        .map((suffix) => `git-pr-preview-${suffix}`)
        .concat([
          "git-pr-open-browser",
          "git-pr-copy-number",
          "git-pr-copy-url",
          "git-pr-open-diff",
          "git-pr-toggle-watch",
        ])) {
        const control = node(id)
        expect(control.screenX).toBeGreaterThanOrEqual(scroll.viewport.screenX)
        expect(control.screenX + control.width).toBeLessThanOrEqual(
          scroll.viewport.screenX + scroll.viewport.width,
        )
        expect(control.screenY + control.height).toBeLessThanOrEqual(40)
        expect(tui.captureCharFrame().split("\n")[control.screenY]?.trim()).not.toBe("")
      }
      await click("git-pr-copy-number")
    }
    expect(copies).toBe(4)
    act(() => tui?.resize(40, 40))
    await renderPreview()
    await click("git-pr-preview-tab-next")
    expect(tui.captureCharFrame()).toContain("GitHub Actions")
  })
}

for (const layout of ["compact", "framed"] as const) {
  test(`${layout} PR dashboard preserves selection and mounted panels across narrow resizes`, async () => {
    process.env.TUIMINAL_GIT_PR_DEMO = "1"
    updateUiSettings({ layout, language: "pt-BR" })
    tui = await testRender(<GitViewer active />, { width: 140, height: 36 })
    await tui.renderOnce()
    await click("git-tab-pr")
    await click("git-pr-row-1")
    const list = node("git-pr-list-panel")
    const preview = node("git-pr-preview-panel")
    const scroll = node("git-pr-preview-scroll") as ScrollBoxRenderable
    for (const width of [90, 64, 40, 140]) {
      act(() => tui?.resize(width, 36))
      await tui.renderOnce()
      expect(node("git-pr-list-panel")).toBe(list)
      expect(node("git-pr-preview-panel")).toBe(preview)
      expect(node("git-pr-preview-scroll")).toBe(scroll)
      expect(list.height).toBeGreaterThan(2)
      expect(scroll.viewport.height).toBeGreaterThan(0)
      expect(preview.screenY + preview.height).toBeLessThanOrEqual(36)
      if (width < 118) {
        expect(preview.screenY).toBeGreaterThanOrEqual(list.screenY + list.height)
        expect(preview.screenX).toBe(list.screenX)
      }
      expect(tui.captureCharFrame()).toContain("equipe/cli #55")
      expect(tui.captureCharFrame()).toContain("MESCLADO")
    }
  })
}
