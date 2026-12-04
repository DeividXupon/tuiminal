import "./setup"
import { afterEach, beforeEach, expect, test } from "bun:test"
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import {
  type BoxRenderable,
  CodeRenderable,
  type Renderable,
  RGBA,
  type ScrollBoxRenderable,
} from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act, useState } from "react"
import { App } from "../../apps/cli/src/App"
import { TutorialOverlay } from "../../apps/cli/src/tutorial/TutorialOverlay"
import type { LanguageId } from "../../packages/core/src/i18n"
import {
  COLORS,
  getUiSettings,
  type LayoutMode,
  PALETTES,
  type PaletteId,
  updateUiSettings,
} from "../../packages/core/src/settings/theme"
import { GIT_TUTORIAL_STEPS, GitViewer } from "../../packages/feature-git/src"
import { getDefaultShortcuts, setToolShortcuts } from "../../packages/core/src/keyboard/bindings"
import { GitCompareWorkspace } from "../../packages/feature-git/src/GitCompareWorkspace"
import { GitBaseWorkspace } from "../../packages/feature-git/src/GitWorkspace"
import { PullRequestsWorkspace } from "../../packages/feature-git/src/PullRequestsWorkspace"
import { loadLocalGitTarget } from "../../packages/feature-git/src/services/local-target"
import {
  selectedLocalGitRoot,
  setSelectedLocalGitRoot,
} from "../../packages/feature-git/src/services/local-target-selection"
import { SectionEditorModal } from "../../packages/feature-git/src/ui/pr/SectionEditorModal"

function diffCodeCells(root: Renderable): CodeRenderable[] {
  return root
    .getChildren()
    .flatMap((child) => (child instanceof CodeRenderable ? [child] : diffCodeCells(child)))
}

let tui: TestRendererSetup | undefined
const initialSettings = getUiSettings()
const initialDemoMode = process.env.TUIMINAL_GIT_PR_DEMO
const initialOnlyTab = process.env.TUIMINAL_ONLY_TAB

async function key(
  name: string,
  options: { shift?: boolean; ctrl?: boolean; option?: boolean } = {},
) {
  act(() => {
    if (name.toLowerCase() === "tab") tui?.mockInput.pressTab(options)
    else if (name.toLowerCase() === "space") tui?.mockInput.pressKey(" ", options)
    else if (name.toLowerCase() === "escape") tui?.mockInput.pressEscape(options)
    else if (name.toLowerCase() === "return" || name.toLowerCase() === "enter") {
      tui?.mockInput.pressEnter()
    } else tui?.mockInput.pressKey(name, options)
  })
  if (name.toLowerCase() === "escape") {
    await act(async () => Bun.sleep(60))
  }
  await tui?.renderOnce()
}

async function click(id: string) {
  if (!tui) throw new Error("TUI not mounted")
  const target = tui.renderer.root.findDescendantById(id)
  if (!target) throw new Error(`Missing mouse target: ${id}`)
  await act(async () => {
    await tui?.mockMouse.click(
      target.screenX + Math.max(0, Math.floor(target.width / 2)),
      target.screenY + Math.max(0, Math.floor(target.height / 2)),
    )
  })
  await tui.renderOnce()
}

async function waitForText(text: string) {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    if (tui?.captureCharFrame().includes(text)) return
  }
  throw new Error(`TUI did not show: ${text}\n${tui?.captureCharFrame()}`)
}

async function waitForFocusedId(prefix: string) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    if (tui?.renderer.currentFocusedRenderable?.id.startsWith(prefix)) return
  }
  throw new Error(`TUI did not focus: ${prefix}`)
}

async function waitForRenderable(id: string) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    const target = tui?.renderer.root.findDescendantById(id)
    if (target?.visible && target.width > 0 && target.height > 0) return target
  }
  throw new Error(`TUI did not render: ${id}\n${tui?.captureCharFrame()}`)
}

function GitTutorialVisualHarness({ targetId }: { targetId: string }) {
  const [activeTargetId, setActiveTargetId] = useState<string | null>(null)
  const step = GIT_TUTORIAL_STEPS.find((candidate) => candidate.targetId === targetId)
  if (!step) throw new Error(`Missing Git tutorial step: ${targetId}`)
  return (
    <box style={{ flexGrow: 1 }}>
      <GitViewer active tutorialMode tutorialTargetId={activeTargetId} />
      <TutorialOverlay open steps={[step]} onClose={() => {}} onStepChange={setActiveTargetId} />
    </box>
  )
}

function renderableBorderSides(panel: BoxRenderable) {
  return (
    panel as unknown as {
      borderSides: { top: boolean; right: boolean; bottom: boolean; left: boolean }
    }
  ).borderSides
}

function expectMiniGraphAnchored(layout: LayoutMode) {
  if (!tui) throw new Error("TUI Git não montada")
  const filesPanel = tui.renderer.root.findDescendantById("git-base-files-panel") as BoxRenderable
  const miniGraph = tui.renderer.root.findDescendantById("git-base-mini-graph") as BoxRenderable
  expect(miniGraph.screenX).toBeGreaterThanOrEqual(filesPanel.screenX)
  expect(miniGraph.screenX + miniGraph.width).toBeLessThanOrEqual(
    filesPanel.screenX + filesPanel.width,
  )
  expect(miniGraph.screenX - filesPanel.screenX).toBe(
    filesPanel.screenX + filesPanel.width - (miniGraph.screenX + miniGraph.width),
  )
  expect(miniGraph.screenY).toBeGreaterThan(filesPanel.screenY)
  expect(filesPanel.screenY + filesPanel.height - (miniGraph.screenY + miniGraph.height)).toBe(
    layout === "framed" ? 1 : 0,
  )
}

async function waitForMiniGraphAnchor(layout: LayoutMode) {
  const expectedInset = layout === "framed" ? 1 : 0
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    const filesPanel = tui?.renderer.root.findDescendantById("git-base-files-panel")
    const miniGraph = tui?.renderer.root.findDescendantById("git-base-mini-graph")
    if (
      filesPanel &&
      miniGraph &&
      miniGraph.screenX - filesPanel.screenX ===
        filesPanel.screenX + filesPanel.width - (miniGraph.screenX + miniGraph.width) &&
      filesPanel.screenY + filesPanel.height - (miniGraph.screenY + miniGraph.height) ===
        expectedInset
    ) {
      expectMiniGraphAnchored(layout)
      return
    }
  }
  const filesPanel = tui?.renderer.root.findDescendantById("git-base-files-panel") as BoxRenderable
  const miniGraph = tui?.renderer.root.findDescendantById("git-base-mini-graph") as BoxRenderable
  const geometry = {
    files: [filesPanel?.screenX, filesPanel?.screenY, filesPanel?.width, filesPanel?.height],
    graph: [miniGraph?.screenX, miniGraph?.screenY, miniGraph?.width, miniGraph?.height],
    borders: filesPanel ? renderableBorderSides(filesPanel) : undefined,
  }
  throw new Error(
    `Mini grafo não ancorado no layout ${layout}: ${JSON.stringify(geometry)}\n${tui?.captureCharFrame()}`,
  )
}

beforeEach(() => setToolShortcuts("git", getDefaultShortcuts("git")))

afterEach(() => {
  act(() => tui?.renderer.destroy())
  tui = undefined
  updateUiSettings(initialSettings)
  setToolShortcuts("git", getDefaultShortcuts("git"))
  if (initialDemoMode === undefined) delete process.env.TUIMINAL_GIT_PR_DEMO
  else process.env.TUIMINAL_GIT_PR_DEMO = initialDemoMode
  if (initialOnlyTab === undefined) delete process.env.TUIMINAL_ONLY_TAB
  else process.env.TUIMINAL_ONLY_TAB = initialOnlyTab
})

test("isolated Git starts on offline Diffs outside a repository and can enter PR", async () => {
  process.env.TUIMINAL_ONLY_TAB = "git"
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<App />, { width: 120, height: 28 })
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    if (tui.captureCharFrame().includes("Nenhum repositório Git encontrado")) break
  }
  expect(tui.captureCharFrame()).toContain("GIT · MODO ISOLADO")
  expect(tui.captureCharFrame()).toContain("Nenhum repositório Git encontrado")
  expect(tui.captureCharFrame()).not.toContain("◆ Runner [$]")
  await key("2")
  expect(tui.captureCharFrame()).toContain("PULL REQUESTS · DEMO")
  await key("1")
  expect(tui.captureCharFrame()).toContain("Nenhum repositório Git encontrado")
})

test("Git tutorial renders the local Diffs screen and essential workflows", async () => {
  updateUiSettings({ layout: "framed", language: "pt-BR" })
  tui = await testRender(<GitViewer active tutorialMode />, { width: 120, height: 30 })
  await tui.renderOnce()

  expect(GIT_TUTORIAL_STEPS).toHaveLength(53)
  for (const step of GIT_TUTORIAL_STEPS.slice(0, 16)) {
    const target = tui.renderer.root.findDescendantById(step.targetId)
    expect(target).toBeDefined()
    expect(target?.visible).toBe(true)
    expect(target?.width ?? 0).toBeGreaterThan(0)
    expect(target?.height ?? 0).toBeGreaterThan(0)
  }
  const frame = tui.captureCharFrame()
  expect(frame).toContain("[C] DIFFS")
  expect(frame).toContain("ARQUIVOS 3")
  expect(frame).toContain("ÁRVORE GIT")
  expect(frame).toContain("[G] Abrir")
  expect(frame).toContain("[S] Stage parcial")
  expect(frame).toContain("[D] Descartar")
  expect(frame).toContain("[V] Unificado")
  expect(frame).toContain("TERMINAL GIT")
  expect(frame).not.toContain("Meus PRs")
  expect(frame).not.toContain("Caixa de entrada")

  const repository = tui.renderer.root.findDescendantById(
    "tutorial-git-repository",
  ) as BoxRenderable
  const files = tui.renderer.root.findDescendantById("tutorial-git-files") as BoxRenderable
  const preview = tui.renderer.root.findDescendantById(
    "tutorial-git-preview-panel",
  ) as BoxRenderable
  const terminal = tui.renderer.root.findDescendantById("tutorial-git-terminal") as BoxRenderable
  const shortcuts = tui.renderer.root.findDescendantById("tutorial-git-shortcuts") as BoxRenderable
  const configuration = tui.renderer.root.findDescendantById("tutorial-git-local-configuration")
  if (!configuration) throw new Error("Missing tutorial project control")
  expect(repository.screenX).toBe(1)
  expect(repository.screenY).toBe(2)
  expect(files.screenY).toBe(repository.screenY + repository.height)
  expect(files.screenY + files.height).toBe(30)
  expect(
    Math.abs(
      configuration.screenX + configuration.width / 2 - repository.screenX - repository.width / 2,
    ),
  ).toBeLessThanOrEqual(0.5)
  expect(files.screenX).toBe(repository.screenX)
  expect(files.width).toBe(31)
  expect(preview.screenX).toBe(files.screenX + files.width + 1)
  expect(terminal.screenX).toBeGreaterThan(preview.screenX)
  expect(terminal.width).toBeLessThan(preview.width)
  expect(terminal.height).toBe(11)
  expect(shortcuts.screenY).toBe(repository.screenY + 1)
  expect(shortcuts.screenX + shortcuts.width).toBeLessThanOrEqual(
    repository.screenX + repository.width,
  )
})

test("Git tutorial highlights the header action button on its help step", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  const finalStep = GIT_TUTORIAL_STEPS.find((step) => step.targetId === "tutorial-git-shortcuts")
  if (!finalStep) throw new Error("Git tutorial requires a final step")
  tui = await testRender(
    <box style={{ flexGrow: 1 }}>
      <GitViewer active tutorialMode />
      <TutorialOverlay open steps={[finalStep]} onClose={() => {}} />
    </box>,
    { width: 120, height: 30 },
  )
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await act(async () => Bun.sleep(30))
    await tui.renderOnce()
    const target = tui.renderer.root.findDescendantById("tutorial-git-shortcuts")
    const outline = tui.renderer.root.findDescendantById("tutorial-target-outline")
    if (
      target?.width &&
      outline &&
      outline.width >= target.width &&
      tui.captureCharFrame().includes("Atalhos disponíveis")
    )
      break
  }

  const frame = tui.captureCharFrame()
  expect(frame).not.toContain("[Tab/H/L/←/→] Árvore/diff/terminal")
  expect(frame).toContain("[?] Ações")
  expect(frame).toContain("Atalhos disponíveis")
  const outline = tui.renderer.root.findDescendantById("tutorial-target-outline") as BoxRenderable
  const actions = tui.renderer.root.findDescendantById("tutorial-git-shortcuts")
  expect(actions).toBeDefined()
  expect(outline.screenY).toBeLessThanOrEqual(actions?.screenY ?? 0)
  expect(outline.width).toBeGreaterThanOrEqual(actions?.width ?? 0)
})

test("Git tutorial enters Compare and presents its complete simulated selector flow", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-compare-selectors" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-compare-selectors")
  await act(async () => Bun.sleep(280))
  await tui.renderOnce()

  const frame = tui.captureCharFrame()
  expect(frame).toContain("[C] COMPARAR")
  expect(frame).toContain("PROJETO")
  expect(frame).toContain("BRANCH BASE")
  expect(tui.renderer.root.findDescendantById("tutorial-git-compare-compared")).toBeDefined()
  expect(frame).toContain("Nenhum checkout será realizado")
  expect(frame).not.toContain("TERMINAL GIT")
})

test("Git Compare tutorial opens the simulated local project configuration", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-compare-project" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-compare-project")
  await act(async () => Bun.sleep(280))
  await tui.renderOnce()

  const frame = tui.captureCharFrame()
  expect(frame).toContain("CONFIGURAÇÕES · GIT")
  expect(frame).toContain("GITHUB")
  expect(tui.renderer.root.findDescendantById("tutorial-git-compare-project")).toBeDefined()
  expect(tui.renderer.root.findDescendantById("tutorial-git-local-branch-row")).toBeDefined()
  expect(frame).toContain("Trocar projeto ou branch")
})

test("Git Compare tutorial opens simulated local and remote ref pickers", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  for (const [targetId, title, selected] of [
    ["tutorial-git-compare-base", "ESCOLHER BRANCH BASE", "main"],
    ["tutorial-git-compare-compared", "ESCOLHER BRANCH COMPARADA", "feature/tutorial"],
  ] as const) {
    tui = await testRender(<GitTutorialVisualHarness targetId={targetId} />, {
      width: 140,
      height: 34,
    })
    await waitForRenderable(targetId)
    await act(async () => Bun.sleep(280))
    await tui.renderOnce()
    const frame = tui.captureCharFrame()
    expect(frame).toContain(title)
    expect(frame).toContain(selected)
    expect(frame).toContain("Filtrar branch")
    act(() => tui?.renderer.destroy())
    tui = undefined
  }
})

test("Git Compare tutorial renders the committed range, file tree, and selected diff", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-compare-summary" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-compare-summary")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("main → feature/tutorial")
  expect(frame).toContain("ARQUIVOS 2")
  expect(frame).toContain("GitTutorialCompareView.tsx")
  expect(frame).toContain("renderBranchComparison")
  expect(tui.renderer.root.findDescendantById("tutorial-git-compare-range")).toBeDefined()
  expect(tui.renderer.root.findDescendantById("tutorial-git-compare-files")).toBeDefined()
  expect(tui.renderer.root.findDescendantById("tutorial-git-compare-diff")).toBeDefined()
})

test("Git Compare tutorial changes the demonstrated result to two columns with [V]", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-compare-layout" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-compare-split-preview")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("[V] 2 colunas")
  expect(frame).toContain("renderLocalDiffs")
  expect(frame).toContain("renderBranchComparison")
  expect(tui.renderer.root.findDescendantById("tutorial-git-compare-layout")).toBeDefined()
})

test("Git Compare tutorial keeps navigation visible and highlights the return control", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-compare-return" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-compare-return")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("[Tab/H/L/←/→] Árvore/diff")
  expect(frame).toContain("[C/Esc] Diffs")
  expect(frame).toContain("Voltar aos Diffs")
})

test("Git tutorial opens the simulated full graph while explaining [G]", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-open-graph" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-graph-rows")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("guided Git tutorial")
  expect(frame).toContain("feature/tutorial")
  expect(tui.renderer.root.findDescendantById("tutorial-git-open-graph")).toBeDefined()
})

test("Git tutorial opens the detailed commit log while explaining [O]", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-open-log" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-log-row-0")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("HISTÓRICO DE COMMITS · TODOS OS BRANCHES")
  expect(frame).toContain("origin/development")
  expect(frame).toContain("Merge: 91c2f06 36d8ab1")
  expect(frame).toContain("Autor: Deivid Xupon <deivid.silva.info@gmail.com>")
  expect(frame).toContain("# Conflicts:")
  expect(frame).toContain("ARQ. 12")
  expect(frame).toContain("+184 −37")
  expect(tui.renderer.root.findDescendantById("tutorial-git-open-log")).toBeDefined()
})

test("Git tutorial opens local project and branch configuration while explaining [Ctrl+P]", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-local-configuration" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-local-configuration-rows")
  await waitForText("CONFIGURAÇÕES · GIT")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("CONFIGURAÇÕES · GIT")
  expect(frame).toContain("GITHUB")
  expect(tui.renderer.root.findDescendantById("tutorial-git-local-project-row")).toBeDefined()
  expect(tui.renderer.root.findDescendantById("tutorial-git-local-branch-row")).toBeDefined()
  expect(frame).not.toContain("[P] Projeto")
  expect(frame).not.toContain("[B] Branch")
})

test("Git tutorial renders the two-column diff while explaining [V]", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-diff-layout" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-layout-split-preview")
  await waitForText("2 colunas")
  await waitForText("return oldTutorial")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("[V]")
  expect(frame).toContain("2 colunas")
  expect(frame).toContain("+ src/features/git/tutorial/steps.ts")
  expect(frame).toContain("return oldTutorial")
  expect(frame).toContain("return describeWorkspace(screen)")
})

test("Git tutorial shows both partial-stage panes while explaining [S]", async () => {
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitTutorialVisualHarness targetId="tutorial-git-partial-stage" />, {
    width: 140,
    height: 34,
  })
  await waitForRenderable("tutorial-git-partial-stage-panes")

  const frame = tui.captureCharFrame()
  expect(frame).toContain("FORA DO STAGE")
  expect(frame).toContain("NO STAGE")
  expect(frame).toContain("[S] Modo: hunk")
  expect(frame).not.toContain("TERMINAL GIT")
})

test("Git opens on Diffs, lazy mounts PR and preserves both tab states", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitViewer active />, { width: 140, height: 32 })
  await tui.renderOnce()

  expect(tui.captureCharFrame()).toContain("[C] DIFFS")
  expect(tui.captureCharFrame()).not.toContain("PULL REQUESTS · DEMO")

  await key("2")
  expect(tui.captureCharFrame()).toContain("PULL REQUESTS · DEMO")
  expect(tui.captureCharFrame()).toContain("integração GitHub")
  expect(tui.captureCharFrame()).toContain("equipe/api #142")
  expect(tui.captureCharFrame()).toContain("ABERTO · main")

  await key("p")
  expect(tui.captureCharFrame()).toContain("ABERTO · main")
  await key("p")
  expect(tui.captureCharFrame()).toContain("ABERTO · main")

  // [G] / [Shift+G] no longer jump; [End] / [Home] still reach the list edges.
  await key("g", { shift: true })
  expect(tui.captureCharFrame()).toContain("▶ ◆ equipe/api #142")
  await key("END")
  expect(tui.captureCharFrame()).toContain("▶ ● equipe/cli #55")
  await key("HOME")
  expect(tui.captureCharFrame()).toContain("▶ ◆ equipe/api #142")

  await key("j")
  expect(tui.captureCharFrame()).toContain("equipe/cli #55")
  await key("f")
  expect(tui.captureCharFrame()).toContain("review-requested:@me")

  await key("1")
  expect(tui.captureCharFrame()).not.toContain("PULL REQUESTS · DEMO")
  await key("2")
  expect(tui.captureCharFrame()).toContain("review-requested:@me")
})

test("Diffs opens its local project and branch settings directly", async () => {
  let opened = 0
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitViewer active onOpenLocalConfiguration={() => (opened += 1)} />, {
    width: 140,
    height: 32,
  })
  await waitForText("[Ctrl+P] Alterar projeto/branch")

  expect(tui.captureCharFrame()).toContain("[Ctrl+P] Alterar projeto/branch")
  await key("p", { ctrl: true })
  expect(opened).toBe(1)
  await click("git-open-local-configuration")
  expect(opened).toBe(2)
})

test("Diffs keeps actions in the header and moves between its file tree and diff", async () => {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-diffs-tui-"))
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(join(repository, "README.md"), "base\n")
  execFileSync("git", ["-C", repository, "add", "README.md"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])
  writeFileSync(join(repository, "HISTORY.md"), "second commit\n")
  execFileSync("git", ["-C", repository, "add", "HISTORY.md"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "second",
  ])
  writeFileSync(join(repository, "README.md"), "base\nchanged\n")
  writeFileSync(join(repository, "notes.txt"), "untracked\n")

  try {
    updateUiSettings({ layout: "framed", language: "pt-BR" })
    tui = await testRender(<GitBaseWorkspace active targetDirectory={repository} />, {
      width: 120,
      height: 30,
    })
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
      if (tui.captureCharFrame().includes("README.md")) break
    }
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()

    const frame = tui.captureCharFrame()
    const fileRow = frame.split("\n").find((line) => line.slice(0, 40).includes("M README.md"))
    expect(fileRow).toBeDefined()
    expect(fileRow?.slice(0, 40)).not.toMatch(/[●○◐]/)
    expect(frame).toContain("[V] Unificado")
    expect(frame).toContain("[O]")
    expect(frame).not.toContain("[Tab/H/L/←/→] Árvore/diff")
    expect(frame).toContain("[?] Ações")
    await waitForMiniGraphAnchor("framed")
    expect(tui.renderer.root.findDescendantById("git-base-shortcut-footer")).toBeUndefined()
    expect(tui.renderer.currentFocusedRenderable?.id).toStartWith("git-file-list-row-")
    expect(
      (
        tui.renderer.root.findDescendantById("git-base-files-panel") as BoxRenderable
      ).borderColor.toInts(),
    ).toEqual(RGBA.fromHex(COLORS.git).toInts())

    await key("l")
    await waitForFocusedId("git-base-diff")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-base-diff")
    expect(
      (
        tui.renderer.root.findDescendantById("git-base-preview-panel") as BoxRenderable
      ).borderColor.toInts(),
    ).toEqual(RGBA.fromHex(COLORS.git).toInts())
    expect(
      (
        tui.renderer.root.findDescendantById("git-base-files-panel") as BoxRenderable
      ).borderColor.toInts(),
    ).toEqual(RGBA.fromHex(COLORS.border).toInts())
    await key("h")
    await waitForFocusedId("git-file-list-row-")
    expect(tui.renderer.currentFocusedRenderable?.id).toStartWith("git-file-list-row-")
    act(() => tui?.mockInput.pressArrow("right"))
    await waitForFocusedId("git-base-diff")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-base-diff")
    await key("tab")
    await waitForFocusedId("git-command-input")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-command-input")
    expect(typeof tui.renderer.root.findDescendantById("git-command-input")?.onKeyDown).toBe(
      "function",
    )
    expect(tui.captureCharFrame()).toContain("TERMINAL GIT")
    expect(tui.captureCharFrame()).toContain("[F10] Maximizar")
    await key("F10")
    expect(tui.captureCharFrame()).toContain("[F10] Restaurar")
    expect(
      (tui.renderer.root.findDescendantById("git-command-console") as BoxRenderable).height,
    ).toBeGreaterThan(11)
    await key("F10")
    expect(tui.captureCharFrame()).toContain("[F10] Maximizar")
    expect(
      (tui.renderer.root.findDescendantById("git-command-console") as BoxRenderable).height,
    ).toBe(11)
    await click("git-command-console-expand")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("[F10] Restaurar")
    await key("F10")
    await act(async () => tui?.mockInput.typeText("status --short"))
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("git status --short")
    act(() => tui?.mockInput.pressEnter())
    await waitForText("❯ git status --short")
    await waitForText("?? notes.txt")
    for (let attempt = 0; attempt < 150; attempt += 1) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
      if (!tui.captureCharFrame().includes("TERMINAL GIT · EXECUTANDO")) break
    }
    expect(tui.captureCharFrame()).not.toContain("TERMINAL GIT · EXECUTANDO")
    await key("tab")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toStartWith("git-file-list-row-")

    await key("d")
    expect(tui.renderer.root.findDescendantById("git-discard-changes-modal")).toBeDefined()
    expect(tui.captureCharFrame()).toContain("DESCARTAR ALTERAÇÕES DO GIT?")
    await key("d")
    for (let attempt = 0; attempt < 50 && existsSync(join(repository, "notes.txt")); attempt += 1) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
    }
    expect(existsSync(join(repository, "notes.txt"))).toBe(false)
    await act(async () => Bun.sleep(100))
    await tui.renderOnce()
    expect(tui.renderer.root.findDescendantById("git-discard-changes-modal")).toBeUndefined()

    const stableDiff = tui.renderer.root.findDescendantById("git-base-diff")
    act(() => tui?.mockInput.pressArrow("down"))
    await tui.renderOnce()
    expect(tui.renderer.root.findDescendantById("git-base-diff")).toBe(stableDiff)

    await key("o")
    const logFrame = tui.captureCharFrame()
    expect(logFrame).toContain("HISTÓRICO DE COMMITS · TODOS OS BRANCHES")
    expect(logFrame).toContain("(main)")
    expect(logFrame).toContain("Autor: Tuiminal Test <tuiminal@example.test>")
    expect(logFrame).toContain("Data:")
    expect(logFrame).toContain("second")
    expect(logFrame).toContain("ARQ. 1")
    expect(logFrame).toContain("+1 −0")
    expect(tui.renderer.root.findDescendantById("git-base-shortcut-footer")).toBeUndefined()
    expect(tui.captureCharFrame()).toContain("[?] Ações")
    await key("l")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-base-history")
    await key("j")
    expect(tui.captureCharFrame()).toContain("2/2  [J/K/↑/↓]")
    act(() => tui?.mockInput.pressArrow("up"))
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("1/2  [J/K/↑/↓]")
    await key("n")
    expect(tui.captureCharFrame()).toContain("1/2  [J/K/↑/↓]")
    await key("g")
    expect(tui.captureCharFrame()).toContain("ÁRVORE DE COMMITS")
    await key("j")
    expect(tui.captureCharFrame()).toContain("2/2  [J/K/↑/↓]")

    act(() => tui?.renderer.destroy())
    tui = undefined
    updateUiSettings({ layout: "compact", language: "pt-BR" })
    tui = await testRender(<GitBaseWorkspace active targetDirectory={repository} />, {
      width: 120,
      height: 30,
    })
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
      if (tui.captureCharFrame().includes("README.md")) break
    }
    await waitForMiniGraphAnchor("compact")
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("Diffs queues stage toggles without blocking or remounting the preview", async () => {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-diffs-stage-tui-"))
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(join(repository, "README.md"), "base\n")
  execFileSync("git", ["-C", repository, "add", "README.md"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])
  writeFileSync(join(repository, "README.md"), "base\nchanged\n")

  try {
    updateUiSettings({ layout: "framed", language: "pt-BR" })
    tui = await testRender(<GitBaseWorkspace active targetDirectory={repository} />, {
      width: 120,
      height: 30,
    })
    await waitForText("README.md")
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
      if (
        tui.renderer.root.findDescendantById("git-base-diff") &&
        !tui.captureCharFrame().includes("MONTANDO PREVIEW")
      )
        break
    }
    const stablePreview = tui.renderer.root.findDescendantById("git-base-diff")
    expect(stablePreview).toBeDefined()

    writeFileSync(join(repository, ".gitattributes"), "README.md filter=tuiminal-stage-delay\n")
    execFileSync("git", [
      "-C",
      repository,
      "config",
      "filter.tuiminal-stage-delay.clean",
      "sleep 0.3; cat",
    ])

    await key("space")
    expect(tui.captureCharFrame()).not.toContain("APLICANDO ALTERAÇÃO")
    expect(tui.captureCharFrame()).not.toContain("MONTANDO PREVIEW")
    expect(tui.renderer.root.findDescendantById("git-base-diff")).toBe(stablePreview)

    await key("space")
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const staged = execFileSync("git", ["-C", repository, "diff", "--cached", "--name-only"], {
        encoding: "utf8",
      }).trim()
      if (!staged && tui.captureCharFrame().includes("Alterações removidas do stage.")) break
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
    }

    expect(
      execFileSync("git", ["-C", repository, "diff", "--cached", "--name-only"], {
        encoding: "utf8",
      }).trim(),
    ).toBe("")
    expect(tui.captureCharFrame()).not.toContain("APLICANDO ALTERAÇÃO")
    expect(tui.captureCharFrame()).not.toContain("MONTANDO PREVIEW")
    expect(tui.renderer.root.findDescendantById("git-base-diff")).toBe(stablePreview)
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("Diffs reaches the end of wide lines with shifted horizontal navigation", async () => {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-diffs-horizontal-tui-"))
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  const originalLines = Array.from(
    { length: 36 },
    (_value, index) => `export const v${index} = ${index}`,
  )
  writeFileSync(join(repository, "wide.ts"), `${originalLines.join("\n")}\n`)
  execFileSync("git", ["-C", repository, "add", "wide.ts"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])
  const changedLines = originalLines.map((line, index) =>
    index === 0 ? `export const message = "${"wide".repeat(70)}END"` : `${line} + 1`,
  )
  writeFileSync(join(repository, "wide.ts"), `${changedLines.join("\n")}\n`)

  try {
    updateUiSettings({ layout: "framed", language: "pt-BR" })
    tui = await testRender(<GitBaseWorkspace active targetDirectory={repository} />, {
      width: 92,
      height: 26,
    })
    await waitForText("wide.ts")
    await key("l")
    await waitForFocusedId("git-base-diff")

    const scrollbox = tui.renderer.root.findDescendantById("git-base-diff") as ScrollBoxRenderable
    expect(scrollbox.scrollWidth).toBe(scrollbox.viewport.width)
    const code = diffCodeCells(scrollbox)[0]
    if (!code) throw new Error("Missing diff code")
    expect(code.maxScrollX).toBeGreaterThan(0)

    await key("l", { shift: true })
    expect(code.scrollX).toBeGreaterThan(0)
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-base-diff")
    act(() => tui?.mockInput.pressArrow("right", { shift: true }))
    await tui.renderOnce()
    expect(code.scrollX).toBeGreaterThan(8)

    for (let index = 0; index < 100; index += 1) await key("l", { shift: true })
    expect(code.scrollX).toBe(code.maxScrollX)

    act(() => scrollbox.scrollTo(37))
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain('END"')
    const endOffset = code.scrollX
    await key("]")
    expect(scrollbox.scrollTop).toBeGreaterThan(0)
    expect(code.scrollX).toBe(endOffset)
    await key("h", { shift: true })
    expect(code.scrollX).toBeLessThan(endOffset)
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-base-diff")
    await key("h")
    await waitForFocusedId("git-file-list-row-")
    expect(tui.renderer.currentFocusedRenderable?.id).toStartWith("git-file-list-row-")
    expect(code.scrollX).toBe(0)
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("Diffs transfers hunks and lines between side-by-side partial stage panes", async () => {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-partial-stage-tui-"))
  const changedIndexes = Array.from({ length: 20 }, (_value, index) => index * 4)
  const baseLines = Array.from({ length: 80 }, (_value, index) => {
    if (index === 0) return "one"
    if (index === 4) return "five"
    if (index === 8) return "nine"
    return `line-${index + 1}`
  })
  const changedLines = baseLines.map((line, index) =>
    changedIndexes.includes(index) ? line.toUpperCase() : line,
  )
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(join(repository, "partial.txt"), `${baseLines.join("\n")}\n`)
  execFileSync("git", ["-C", repository, "add", "partial.txt"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])
  writeFileSync(join(repository, "partial.txt"), `${changedLines.join("\n")}\n`)

  try {
    updateUiSettings({ layout: "framed", language: "pt-BR" })
    tui = await testRender(<GitBaseWorkspace active targetDirectory={repository} />, {
      width: 120,
      height: 34,
    })
    await waitForText("partial.txt")
    await waitForFocusedId("git-file-list-row-")
    await key("return")
    await waitForFocusedId("git-base-diff")
    await key("v")
    await key("v")
    await key("s")
    await waitForText("STAGE PARCIAL · UNIFICADO")
    // The heading renders before the asynchronous Git reads populate either pane.
    await waitForRenderable("git-partial-stage-available-unstaged-hunk:0")

    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-available")
    expect(tui.renderer.root.findDescendantById("git-command-console")).toBeUndefined()
    const availablePanel = tui.renderer.root.findDescendantById(
      "git-partial-stage-available-panel",
    ) as BoxRenderable
    const selectedPanel = tui.renderer.root.findDescendantById(
      "git-partial-stage-selected-panel",
    ) as BoxRenderable
    expect(availablePanel.screenX + availablePanel.width).toBeLessThanOrEqual(selectedPanel.screenX)
    expect(tui.captureCharFrame()).toContain("FORA DO STAGE")
    expect(tui.captureCharFrame()).toContain("NO STAGE")
    const activeHunk = tui.renderer.root.findDescendantById(
      "git-partial-stage-available-unstaged-hunk:0",
    ) as BoxRenderable
    expect(renderableBorderSides(activeHunk).left).toBe(true)
    expect(activeHunk.borderColor.toInts()).toEqual(RGBA.fromHex(COLORS.git).toInts())
    expect(
      tui.renderer.root.findDescendantById("git-partial-stage-available-unstaged-code-line:0:0"),
    ).toBeDefined()
    for (let index = 1; index < changedIndexes.length; index += 1) await key("j")
    const availableScroll = tui.renderer.root.findDescendantById(
      "git-partial-stage-available",
    ) as ScrollBoxRenderable
    const lastHunk = tui.renderer.root.findDescendantById(
      `git-partial-stage-available-unstaged-row-hunk:${changedIndexes.length - 1}`,
    ) as BoxRenderable
    const actionFooter = tui.renderer.root.findDescendantById(
      "git-base-action-footer",
    ) as BoxRenderable
    const viewportBottom = availableScroll.viewport.screenY + availableScroll.viewport.height
    expect(availableScroll.scrollTop).toBeGreaterThan(0)
    expect(lastHunk.screenY).toBeGreaterThanOrEqual(availableScroll.viewport.screenY)
    expect(lastHunk.screenY + lastHunk.height).toBeLessThanOrEqual(viewportBottom)
    expect(viewportBottom).toBeLessThanOrEqual(actionFooter.screenY)
    for (let index = 1; index < changedIndexes.length; index += 1) await key("k")
    await key("space")
    expect(tui.captureCharFrame()).toContain("1 selecionado(s)")
    await key("space")
    expect(tui.captureCharFrame()).toContain("2 selecionado(s)")
    await key("s")
    expect(tui.captureCharFrame()).toContain("[S] Modo: linha")
    expect(
      tui.renderer.root.findDescendantById("git-partial-stage-selected-unstaged-code-line:0:0"),
    ).toBeDefined()
    expect(tui.captureCharFrame()).toContain("4 selecionado(s)")
    expect(tui.captureCharFrame()).toContain("+ ONE")
    expect(tui.captureCharFrame()).toContain("+ FIVE")
    await key("s")
    await key("return")
    await waitForText("Stage parcial aplicado.")
    expect(tui.renderer.root.findDescendantById("git-command-console")).toBeDefined()

    let staged = execFileSync("git", ["-C", repository, "diff", "--cached"], {
      encoding: "utf8",
    })
    expect(staged).toContain("+ONE")
    expect(staged).toContain("+FIVE")
    expect(staged).not.toContain("+NINE")

    await key("s")
    await waitForText("STAGE PARCIAL · UNIFICADO")
    await waitForRenderable("git-partial-stage-available-unstaged-hunk:0")
    expect(tui.captureCharFrame()).toContain("2 selecionado(s)")
    await key("l")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-selected")
    await key("space")
    await key("escape")
    await waitForText("Stage parcial aplicado.")

    staged = execFileSync("git", ["-C", repository, "diff", "--cached"], {
      encoding: "utf8",
    })
    const unstaged = execFileSync("git", ["-C", repository, "diff"], { encoding: "utf8" })
    expect(staged).not.toContain("+ONE")
    expect(staged).toContain("+FIVE")
    expect(unstaged).toContain("+ONE")
    expect(unstaged).toContain("+NINE")

    await key("s")
    await waitForText("STAGE PARCIAL · UNIFICADO")
    await waitForRenderable("git-partial-stage-available-unstaged-hunk:0")
    await key("s")
    expect(tui.captureCharFrame()).toContain("[S] Modo: linha")
    expect(tui.captureCharFrame()).toContain("2 selecionado(s)")
    await key("escape")
    expect(tui.renderer.root.findDescendantById("git-partial-stage-split")).toBeUndefined()

    await key("s")
    await waitForText("STAGE PARCIAL · UNIFICADO")
    await waitForRenderable("git-partial-stage-available-unstaged-hunk:0")
    await key("h")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-available")
    await key("l")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-selected")
    await key("l")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-selected")
    await key("tab")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-available")
    await key("tab", { shift: true })
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-selected")
    await key("t")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-partial-stage-selected")
    expect(tui.renderer.root.findDescendantById("git-partial-stage-split")).toBeDefined()
    await key("escape")
    expect(tui.renderer.root.findDescendantById("git-partial-stage-split")).toBeUndefined()
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("Git command terminal preserves multiline output and scrolls", async () => {
  let localConfigurationOpens = 0
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-git-terminal-tui-"))
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(join(repository, "README.md"), "base\n")
  execFileSync("git", ["-C", repository, "add", "README.md"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])
  execFileSync("git", ["-C", repository, "branch", "feature/autocomplete"])
  for (let index = 0; index < 14; index += 1) {
    writeFileSync(join(repository, `file-${String(index).padStart(2, "0")}.txt`), `${index}\n`)
  }

  try {
    updateUiSettings({ layout: "framed", language: "pt-BR" })
    tui = await testRender(
      <GitBaseWorkspace
        active
        targetDirectory={repository}
        onOpenLocalConfiguration={() => (localConfigurationOpens += 1)}
      />,
      { width: 120, height: 30 },
    )
    await waitForText("file-00.txt")
    await key("t")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-command-input")
    await key("p", { ctrl: true })
    expect(localConfigurationOpens).toBe(0)
    await act(async () => tui?.mockInput.typeText("sw"))
    await waitForText("switch · comando Git")
    await key("escape")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-command-input")
    expect(tui.renderer.root.findDescendantById("git-command-suggestions")).toBeUndefined()
    await act(async () => tui?.mockInput.typeText("i"))
    await waitForText("switch · comando Git")
    await key("y", { ctrl: true })
    await waitForText("feature/autocomplete · branch local")
    await key("n", { ctrl: true })
    await key("p", { ctrl: true })
    expect(localConfigurationOpens).toBe(0)
    expect(tui.captureCharFrame()).toContain("▶ main · branch atual")
    await key("n", { ctrl: true })
    await key("y", { ctrl: true })
    expect(tui.captureCharFrame()).toContain("git switch feature/autocomplete")
    act(() => tui?.mockInput.pressEnter())
    await waitForText("❯ git switch feature/autocomplete")
    await act(async () => Bun.sleep(100))
    await tui.renderOnce()
    await act(async () => tui?.mockInput.typeText("sta"))
    await waitForText("status · comando Git")
    await click("git-command-suggestion-1")
    await waitForText("--short · opção")
    await click("git-command-suggestion-0")
    expect(tui.captureCharFrame()).toContain("git status --short")
    act(() => tui?.mockInput.pressEnter())
    await act(async () => Bun.sleep(200))
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("?? file-13.txt")

    const output = tui.renderer.root.findDescendantById("git-command-output") as ScrollBoxRenderable
    expect(output.scrollHeight).toBeGreaterThan(output.viewport.height)
    expect(output.scrollTop).toBeGreaterThan(0)
    expect(tui.captureCharFrame()).not.toContain("file-12.txt · ?? file-13.txt")

    const bottom = output.scrollTop
    act(() => tui?.mockInput.pressArrow("up"))
    await tui.renderOnce()
    expect(output.scrollTop).toBeLessThan(bottom)
    const afterKeyboard = output.scrollTop
    await act(async () => {
      await tui?.mockMouse.scroll(output.viewport.screenX + 1, output.viewport.screenY + 1, "up")
      await tui?.renderOnce()
    })
    expect(output.scrollTop).toBeLessThan(afterKeyboard)
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("Git command terminal releases focus on Escape in a clean worktree", async () => {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-git-terminal-escape-tui-"))
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(join(repository, "README.md"), "base\n")
  execFileSync("git", ["-C", repository, "add", "README.md"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])

  try {
    updateUiSettings({ layout: "framed", language: "pt-BR" })
    tui = await testRender(<GitBaseWorkspace active targetDirectory={repository} />, {
      width: 120,
      height: 30,
    })
    await waitForText("Working tree limpo")
    await key("t")
    await waitForFocusedId("git-command-input")
    await key("escape")
    expect(tui.renderer.currentFocusedRenderable?.id).toBeUndefined()
    await act(async () => tui?.mockInput.typeText("xy"))
    await tui.renderOnce()
    expect(tui.captureCharFrame()).not.toContain("git xy")
    await key("t")
    await waitForFocusedId("git-command-input")
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("Diffs renders a single-child folder chain as separate lines and one navigation block", async () => {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-diffs-folders-tui-"))
  const directory = join(repository, "usr", "outra-pasta", "mais-uma", "outra")
  mkdirSync(directory, { recursive: true })
  const file = join(directory, "arquivo.js")
  const siblingFile = join(directory, "segundo.js")
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(file, "base\n")
  writeFileSync(siblingFile, "base\n")
  execFileSync("git", ["-C", repository, "add", "."])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])
  writeFileSync(file, "base\nchanged\n")
  writeFileSync(siblingFile, "base\nchanged\n")

  try {
    updateUiSettings({ layout: "framed", language: "pt-BR" })
    tui = await testRender(<GitBaseWorkspace active targetDirectory={repository} />, {
      width: 120,
      height: 30,
    })
    await waitForText("arquivo.js")

    const treeLines = tui
      .captureCharFrame()
      .split("\n")
      .map((line) => line.slice(0, 40))
    const folderRows = ["usr/", "outra-pasta/", "mais-uma/", "outra/"].map((name) =>
      treeLines.findIndex((line) => line.includes(name)),
    )
    expect(folderRows.every((row) => row >= 0)).toBe(true)
    expect(folderRows).toEqual(folderRows.map((_row, index) => (folderRows[0] ?? 0) + index))
    expect(treeLines.some((line) => line.includes("usr/outra-pasta"))).toBe(false)
    act(() => tui?.renderer.root.findDescendantById("git-file-list-row-1")?.focus())
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-file-list-row-1")

    await key("k")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-file-list-row-0")
    await key("j")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-file-list-row-1")

    await key("k")
    await key("space")
    await waitForText("Alterações selecionadas adicionadas ao stage.")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-file-list-row-0")
    expect(tui.captureCharFrame()).not.toContain("Os arquivos selecionados já estão no stage.")
    expect(
      execFileSync("git", ["-C", repository, "diff", "--cached", "--name-only"], {
        encoding: "utf8",
      })
        .trim()
        .split("\n"),
    ).toEqual([
      "usr/outra-pasta/mais-uma/outra/arquivo.js",
      "usr/outra-pasta/mais-uma/outra/segundo.js",
    ])

    await key("space")
    let stagedAfterRestore = "pending"
    for (let attempt = 0; attempt < 100; attempt += 1) {
      stagedAfterRestore = execFileSync(
        "git",
        ["-C", repository, "diff", "--cached", "--name-only"],
        { encoding: "utf8" },
      ).trim()
      if (!stagedAfterRestore) break
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
    }
    expect(stagedAfterRestore).toBe("")
    await waitForText("Alterações selecionadas removidas do stage.")
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("Diffs toggles into the local branch comparison selector", async () => {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-compare-toggle-tui-"))
  const previousRoot = selectedLocalGitRoot()
  try {
    execFileSync("git", ["init", "--quiet", "--initial-branch=compare-fixture", repository])
    execFileSync("git", [
      "-C",
      repository,
      "-c",
      "user.name=Tuiminal Test",
      "-c",
      "user.email=tuiminal@example.test",
      "commit",
      "--quiet",
      "--allow-empty",
      "-m",
      "comparison fixture",
    ])
    setSelectedLocalGitRoot(repository)
    updateUiSettings({ layout: "compact", language: "pt-BR" })
    tui = await testRender(<GitViewer active />, { width: 140, height: 32 })
    await waitForText("compare-fixture")

    expect(tui.captureCharFrame()).toContain("[1] [C] DIFFS")
    await key("c")
    await waitForText("BRANCH COMPARADA")
    await waitForText(basename(repository))
    const compareFrame = tui.captureCharFrame()
    expect(compareFrame).toContain("[C] COMPARAR")
    expect(compareFrame).toContain("PROJETO")
    expect(compareFrame).toContain("BRANCH BASE")
    expect(compareFrame).toContain("BRANCH COMPARADA")
    expect(compareFrame).toContain("Nenhum checkout será realizado")

    act(() => tui?.mockInput.pressEscape())
    await act(async () => Bun.sleep(60))
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("[C] DIFFS")

    await click("git-mode-compare")
    expect(tui.captureCharFrame()).toContain("[C] COMPARAR")
    await waitForRenderable("git-compare-base")
    await click("git-compare-base")
    await waitForText("ESCOLHER BRANCH BASE")
    expect(tui.captureCharFrame()).toContain("ESCOLHER BRANCH BASE")
    await act(async () => {
      tui?.mockInput.pressEscape()
      await Bun.sleep(60)
    })
    await tui.renderOnce()
    expect(tui.captureCharFrame()).not.toContain("ESCOLHER BRANCH BASE")
    expect(tui.captureCharFrame()).toContain("[C] COMPARAR")
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    setSelectedLocalGitRoot(previousRoot)
    rmSync(repository, { recursive: true, force: true })
  }
})

test("branch comparison selects two refs and renders their diff without checkout", async () => {
  setToolShortcuts("git", getDefaultShortcuts("git"))
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-compare-tui-"))
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(join(repository, "README.md"), "base\n")
  execFileSync("git", ["-C", repository, "add", "README.md"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "base",
  ])
  execFileSync("git", ["-C", repository, "switch", "--quiet", "-c", "feature"])
  writeFileSync(
    join(repository, "feature.ts"),
    `export const ready = true; export const description = "${"comparison".repeat(30)}"\n`,
  )
  execFileSync("git", ["-C", repository, "add", "feature.ts"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Tuiminal Test",
    "-c",
    "user.email=tuiminal@example.test",
    "commit",
    "--quiet",
    "-m",
    "feature",
  ])

  try {
    tui = await testRender(
      <GitCompareWorkspace active targetDirectory={repository} onExit={() => {}} />,
      { width: 120, height: 32 },
    )
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
      if (tui.captureCharFrame().includes("feature")) break
    }

    await click("git-compare-base")
    await act(async () => Bun.sleep(10))
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-branch-list")
    act(() => tui?.mockInput.pressArrow("down"))
    await tui.renderOnce()
    act(() => tui?.mockInput.pressEnter())
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("main")

    await click("git-compare-compared")
    await act(async () => Bun.sleep(10))
    act(() => tui?.mockInput.pressEnter())
    await tui.renderOnce()
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
      const currentFrame = tui.captureCharFrame()
      if (currentFrame.includes("ARQUIVOS 1") && currentFrame.includes("feature.ts")) break
    }
    const frame = tui.captureCharFrame()
    expect(frame).toContain("main → feature")
    expect(frame).toContain("1 ARQUIVOS")
    expect(frame).toContain("ARQUIVOS 1")
    expect(frame).toContain("feature.ts")
    expect(frame).toContain("[Tab/H/L/←/→] Árvore/diff")
    expect(tui.renderer.root.findDescendantById("git-compare-file-list")).not.toBeNull()
    expect(tui.renderer.root.findDescendantById("git-compare-shortcut-footer")?.zIndex).toBe(30)

    await act(async () => Bun.sleep(20))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-file-list")
    const filesPanel = tui.renderer.root.findDescendantById(
      "git-compare-files-panel",
    ) as BoxRenderable
    const diffPanel = tui.renderer.root.findDescendantById(
      "git-compare-diff-panel",
    ) as BoxRenderable
    expect(renderableBorderSides(filesPanel).left).toBe(true)
    expect(renderableBorderSides(diffPanel).left).toBe(false)
    expect(filesPanel.borderColor.toInts()).toEqual(RGBA.fromHex(COLORS.git).toInts())
    await key("l")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-diff")
    expect(renderableBorderSides(filesPanel).left).toBe(false)
    expect(renderableBorderSides(diffPanel).left).toBe(true)
    expect(diffPanel.borderColor.toInts()).toEqual(RGBA.fromHex(COLORS.git).toInts())
    const compareScroll = tui.renderer.root.findDescendantById(
      "git-compare-diff",
    ) as ScrollBoxRenderable
    expect(compareScroll.scrollWidth).toBe(compareScroll.viewport.width)
    const compareCode = diffCodeCells(compareScroll)[0]
    if (!compareCode) throw new Error("Missing comparison code")
    await key("l", { shift: true })
    expect(compareCode.scrollX).toBeGreaterThan(0)
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-diff")
    const compareOffset = compareCode.scrollX
    act(() => tui?.mockInput.pressArrow("left", { shift: true }))
    for (let attempt = 0; attempt < 50 && compareCode.scrollX >= compareOffset; attempt++) {
      await act(async () => Bun.sleep(10))
      await tui.renderOnce()
    }
    expect(compareCode.scrollX).toBeLessThan(compareOffset)
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-diff")
    await key("h")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-file-list")
    act(() => tui?.mockInput.pressArrow("right"))
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-diff")
    await key("tab")
    await act(async () => Bun.sleep(10))
    await tui.renderOnce()
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-compare-file-list")

    const wideLines = frame.split("\n")
    const wideProjectRow = wideLines.findIndex((line) => line.includes("PROJETO"))
    expect(wideLines.findIndex((line) => line.includes("BRANCH BASE"))).toBe(wideProjectRow)
    expect(wideLines.findIndex((line) => line.includes("BRANCH COMPARADA"))).toBe(wideProjectRow)

    await key("v")
    await key("v")
    const inlineFrame = tui.captureCharFrame()
    expect(inlineFrame).toContain("[V] Intralinha")
    expect(inlineFrame).toContain("ARQUIVOS 1")
    expect(inlineFrame).toContain("feature.ts")
    expect(inlineFrame).toContain("export const ready = true")

    act(() => tui?.resize(90, 36))
    await tui.renderOnce()
    const narrowFrame = tui.captureCharFrame()
    const narrowLines = narrowFrame.split("\n")
    const projectRow = narrowLines.findIndex((line) => line.includes("PROJETO"))
    const baseRow = narrowLines.findIndex((line) => line.includes("BRANCH BASE"))
    const comparedRow = narrowLines.findIndex((line) => line.includes("BRANCH COMPARADA"))
    expect(projectRow).toBeLessThan(baseRow)
    expect(baseRow).toBeLessThan(comparedRow)
    expect(narrowFrame).toContain("[Tab/H/L] Painel")
    expect(narrowFrame).toContain("[C/Esc] Diffs")
    expect((await loadLocalGitTarget(repository)).branch).toBe("feature")
    const listeners = tui.renderer.keyInput.listenerCount("keypress")
    for (let cycle = 0; cycle < 2; cycle++) {
      await key("b")
      await waitForFocusedId("git-compare-branch-list")
      await key("escape")
      expect(tui.renderer.root.findDescendantById("git-compare-branch-picker")).toBeUndefined()
      expect(tui.renderer.keyInput.listenerCount("keypress")).toBe(listeners)
    }
  } finally {
    act(() => tui?.renderer.destroy())
    tui = undefined
    rmSync(repository, { recursive: true, force: true })
  }
})

test("narrow PR view keeps both panels while Vim keys change focus and tabs", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitViewer active />, { width: 64, height: 18 })
  await tui.renderOnce()
  await key("2")

  expect(tui.captureCharFrame()).toContain("equipe/api #142")
  expect(tui.captureCharFrame()).toContain("ABERTO · main")
  const listPanel = await waitForRenderable("git-pr-list-panel")
  const previewPanel = await waitForRenderable("git-pr-preview-panel")
  expect(previewPanel.screenY).toBeGreaterThanOrEqual(listPanel.screenY + listPanel.height)
  await key("l")
  expect(tui.captureCharFrame()).toContain("equipe/api #142")
  expect(tui.captureCharFrame()).toContain("ABERTO · main")
  await key("v")
  await key("j")
  expect(tui.captureCharFrame()).toContain("GitHub Actions")
  await key("v")
  await waitForText("Comentário fictício")
  await key("v")
  await waitForText("copiar SHA")
  expect(tui.captureCharFrame()).toContain("9ab13cd90e")
  await key("v")
  await waitForText("PullRequestsWorkspace.tsx")
  await key("h")
  expect(tui.captureCharFrame()).toContain("equipe/api #142")
  expect(tui.renderer.root.findDescendantById("git-pr-list-panel")).toBe(listPanel)
  expect(tui.renderer.root.findDescendantById("git-pr-preview-panel")).toBe(previewPanel)
})

test("medium PR view stacks the list and preview without hiding either", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitViewer active />, { width: 90, height: 36 })
  await tui.renderOnce()
  await key("2")
  const frame = tui.captureCharFrame()
  expect(frame).toContain("equipe/api #142")
  expect(frame).toContain("ABERTO · main")
  expect(frame).toContain("Corrigir invalidação")
  const listPanel = tui.renderer.root.findDescendantById("git-pr-list-panel") as BoxRenderable
  const previewPanel = tui.renderer.root.findDescendantById("git-pr-preview-panel") as BoxRenderable
  expect(renderableBorderSides(listPanel)).toEqual({
    top: false,
    right: false,
    bottom: false,
    left: true,
  })
  expect(renderableBorderSides(previewPanel).left).toBe(false)
  expect(listPanel.borderColor.toInts()).toEqual(RGBA.fromHex(COLORS.git).toInts())

  await key("l")
  await tui.renderOnce()
  expect(renderableBorderSides(listPanel).left).toBe(false)
  expect(renderableBorderSides(previewPanel)).toEqual({
    top: false,
    right: false,
    bottom: false,
    left: true,
  })
  expect(previewPanel.borderColor.toInts()).toEqual(RGBA.fromHex(COLORS.git).toInts())
})

test("mouse reaches Git tabs, sections, rows, preview tabs and actions", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitViewer active />, { width: 140, height: 32 })
  await tui.renderOnce()
  await click("git-tab-pr")
  expect(tui.captureCharFrame()).toContain("PULL REQUESTS · DEMO")
  await click("git-pr-section-1")
  expect(tui.captureCharFrame()).toContain("review-requested:@me")
  await click("git-pr-section-0")
  await click("git-pr-row-1")
  expect(tui.captureCharFrame()).toContain("▶ ● equipe/cli #55")
  await click("git-pr-preview-tab-checks")
  expect(tui.captureCharFrame()).toContain("GitHub Actions")
  await click("git-pr-open-actions")
  expect(tui.captureCharFrame()).toContain("AÇÕES DO GIT · PULL REQUESTS")
})

test("PR dashboard survives the documented size, language, palette and layout matrix", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  const languages: LanguageId[] = ["pt-BR", "en", "es", "ja", "zh-CN", "ko"]
  const sizes = [
    [40, 12],
    [60, 18],
    [80, 24],
    [120, 30],
    [160, 45],
    [220, 60],
  ] as const
  const palettes = Object.keys(PALETTES) as PaletteId[]
  const layouts: LayoutMode[] = ["framed", "compact"]
  const variants = [
    ...languages.flatMap((language, index) =>
      sizes.map(([width, height], sizeIndex) => ({
        language,
        width,
        height,
        palette: palettes[(index + sizeIndex) % palettes.length] ?? "prime",
        layout: layouts[(index + sizeIndex) % layouts.length] ?? "compact",
      })),
    ),
    ...palettes.flatMap((palette) =>
      layouts.map((layout) => ({
        language: "pt-BR" as const,
        width: 120,
        height: 30,
        palette,
        layout,
      })),
    ),
  ]
  for (const variant of variants) {
    updateUiSettings({
      language: variant.language,
      palette: variant.palette,
      layout: variant.layout,
    })
    const renderer = await testRender(<PullRequestsWorkspace active />, {
      width: variant.width,
      height: variant.height,
    })
    await renderer.renderOnce()
    const frame = renderer.captureCharFrame()
    expect(frame).toContain("PR")
    expect(frame).not.toContain("undefined")
    act(() => renderer.renderer.destroy())
  }
})

test("query editor applies explicitly and Escape follows the input focus stack", async () => {
  let applied = ""
  let closes = 0
  tui = await testRender(
    <SectionEditorModal
      open
      mode="query"
      initialTitle="Meus PRs"
      initialQuery=""
      onClose={() => {
        closes += 1
      }}
      onApply={(query) => {
        applied = query
      }}
      onSave={() => undefined}
    />,
    { width: 100, height: 28 },
  )
  await act(async () => Bun.sleep(10))
  await tui.renderOnce()
  expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-pr-section-editor-query")
  await act(async () => tui?.mockInput.typeText("is:open   label:bug"))
  act(() => tui?.mockInput.pressEnter())
  await tui.renderOnce()
  expect(applied).toBe("is:open label:bug")
  await key("ESCAPE")
  expect(closes).toBe(0)
  expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-pr-section-editor-modal")
  await key("ESCAPE")
  expect(closes).toBe(1)
})

test("action input owns number keys and Escape unwinds one focus layer at a time", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitViewer active />, { width: 140, height: 32 })
  await tui.renderOnce()
  await key("2")
  await key("c")
  await act(async () => Bun.sleep(10))
  await tui.renderOnce()

  expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-pr-action-input")
  await act(async () => tui?.mockInput.typeText("2 comentário"))
  await tui.renderOnce()
  expect(tui.captureCharFrame()).toContain("COMENTAR")
  expect(tui.captureCharFrame()).toContain("2 comentário")
  expect(tui.captureCharFrame()).not.toContain("[C] DIFFS\n")

  await key("ESCAPE")
  expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-pr-action-modal")
  expect(tui.captureCharFrame()).toContain("COMENTAR")
  await key("ESCAPE")
  expect(tui.captureCharFrame()).not.toContain("NADA SERÁ EXECUTADO")
  expect(tui.captureCharFrame()).toContain("PULL REQUESTS · DEMO")
})

test("PR activity comments expose reaction and reply flows to the keyboard", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<PullRequestsWorkspace active />, { width: 120, height: 30 })
  await tui.renderOnce()

  await key("l")
  await key("v")
  await key("v")
  expect(tui.captureCharFrame()).toContain("[E] Nova reação")
  expect(tui.captureCharFrame()).toContain("[Enter] Responder")
  expect(tui.captureCharFrame()).toContain("↳ @ana")
  expect(tui.captureCharFrame()).toContain("Resposta fictícia agrupada sob o comentário.")

  await key("e")
  await act(async () => Bun.sleep(10))
  await tui.renderOnce()
  expect(tui.captureCharFrame()).toContain("REAGIR NO COMENTÁRIO")
  expect(tui.captureCharFrame()).toContain("👍")
  expect(tui.captureCharFrame()).toContain("👀")
  expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-pr-action-modal")
  await key("ESCAPE")
  expect(tui.captureCharFrame()).not.toContain("REAGIR NO COMENTÁRIO")
  expect(tui.renderer.currentFocusedRenderable?.id).toBeUndefined()

  await key("j")
  expect(tui.captureCharFrame()).toContain("[E] Reagir")
  await key("RETURN")
  expect(tui.captureCharFrame()).toContain("RESPONDER COMENTÁRIO")
  await act(async () => Bun.sleep(10))
  await tui.renderOnce()
  expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-pr-action-input")
})

test("PR activity navigates reviews and events without retargeting comment actions", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<PullRequestsWorkspace active />, { width: 120, height: 30 })
  await tui.renderOnce()
  await key("l")
  await key("v")
  await key("v")
  await key("j")
  await key("j")
  const review = tui
    .captureCharFrame()
    .split("\n")
    .find((line) => line.includes("▶ @ana"))
  expect(review).toMatch(/\d{2}\/\d{2}/)
  expect(tui.captureCharFrame()).toContain("Revisão fictícia para validar a interface.")
  expect(tui.captureCharFrame()).not.toContain("[Enter] Responder")
  await key("e")
  await key("RETURN")
  expect(tui.captureCharFrame()).not.toContain("COMENTÁRIO")
  await key("j")
  expect(tui.captureCharFrame()).not.toContain("▶ @ana")
  expect(tui.captureCharFrame()).not.toContain("[E] Reagir")
  await key("k")
  expect(tui.captureCharFrame()).toContain("▶ @ana")
  await click("git-pr-activity-1-select")
  await key("RETURN")
  expect(tui.captureCharFrame()).toContain("RESPONDER COMENTÁRIO")
  expect(tui.captureCharFrame()).toContain("@ana")
})

test("action menu and remote diff are navigable without leaving PR", async () => {
  process.env.TUIMINAL_GIT_PR_DEMO = "1"
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  tui = await testRender(<GitViewer active />, { width: 140, height: 32 })
  await tui.renderOnce()
  await key("2")
  await key("?")
  expect(tui.captureCharFrame()).toContain("AÇÕES DO GIT · PULL REQUESTS")
  expect(
    tui.renderer.root.findDescendantById("git-action-palette-row-mutation:comment"),
  ).toBeTruthy()
  await key("ESCAPE")

  await key("d")
  expect(tui.captureCharFrame()).toContain("DIFF · equipe/api #142")
  await waitForText("src/cache.ts")
  expect(tui.captureCharFrame()).toContain("src/cache.ts")
  await key("v")
  expect(tui.captureCharFrame()).toContain("SPLIT")
  await key("ESCAPE")
  expect(tui.captureCharFrame()).toContain("PULL REQUESTS · DEMO")
})
