import { describe, expect, test } from "bun:test"
import {
  estimateTutorialTextHeight,
  getTutorialSteps,
} from "../apps/cli/src/tutorial/TutorialOverlay"
import { translateUi } from "../packages/core/src/i18n/index"
import { GIT_REMOTE_TUTORIAL_STEPS } from "../packages/feature-git/src/tutorial/remote-steps"

const DATABASE_TUTORIAL_SOURCES = await Promise.all(
  [
    "DatabaseTutorialDemo.tsx",
    "DatabaseTutorialCatalog.tsx",
    "DatabaseTutorialData.tsx",
    "DatabaseTutorialFooter.tsx",
    "DatabaseTutorialQuery.tsx",
    "DatabaseTutorialDialogs.tsx",
    "fixtures.ts",
  ].map((filename) =>
    Bun.file(
      new URL(`../packages/feature-database/src/tutorial/${filename}`, import.meta.url),
    ).text(),
  ),
)
const GIT_TUTORIAL_SOURCE = (
  await Promise.all(
    [
      "GitTutorialDemo.tsx",
      "GitTutorialCompareView.tsx",
      "GitTutorialComparePicker.tsx",
      "GitTutorialCompareResult.tsx",
      "GitTutorialDiffView.tsx",
      "GitTutorialLogView.tsx",
      "GitTutorialProjectModal.tsx",
      "GitTutorialStateViews.tsx",
    ].map((filename) =>
      Bun.file(new URL(`../packages/feature-git/src/tutorial/${filename}`, import.meta.url)).text(),
    ),
  )
).join("\n")
const TERMINAL_TUTORIAL_SOURCES = await Promise.all(
  [
    "TerminalTutorialAgentFixtures.ts",
    "TerminalTutorialDemo.tsx",
    "TerminalTutorialDialogs.tsx",
    "TerminalTutorialFixtures.ts",
    "TerminalTutorialPanes.tsx",
    "TerminalTutorialSidebar.tsx",
    "TerminalTutorialVisualState.ts",
  ].map((filename) =>
    Bun.file(
      new URL(`../packages/feature-terminal/src/tutorial/${filename}`, import.meta.url),
    ).text(),
  ),
)
const HTTP_TUTORIAL_SOURCE = await Bun.file(
  new URL("../packages/feature-http/src/tutorial/HttpTutorialDemo.tsx", import.meta.url),
).text()

describe("contextual tutorial", () => {
  test("keeps dedicated tours focused on the active tool", () => {
    for (const screen of ["runner"]) {
      const steps = getTutorialSteps(screen)
      expect(steps.length).toBeGreaterThan(1)
      expect(steps.every((step) => step.targetId.startsWith("tutorial-runner-"))).toBe(true)
      expect(steps.some((step) => step.targetId === "tutorial-app-header")).toBe(false)
      expect(steps.some((step) => step.targetId === "tutorial-settings-button")).toBe(false)
    }
  })

  test("covers the HTTP request/response flow with translated stable demo targets", () => {
    const steps = getTutorialSteps("http")
    expect(steps.length).toBeGreaterThanOrEqual(6)
    expect(new Set(steps.map((step) => step.targetId)).size).toBe(steps.length)
    for (const step of steps) {
      expect(HTTP_TUTORIAL_SOURCE).toContain(`id="${step.targetId}"`)
      for (const value of [step.group, step.title, step.description, step.hint]) {
        if (value) expect(translateUi(value, "en")).not.toBe(value)
      }
    }
  })

  test("tours Term Agents from the basics to remote agents with simulated views", async () => {
    const { terminalTutorialVisualState } = await import(
      "../packages/feature-terminal/src/tutorial/TerminalTutorialVisualState"
    )
    const steps = getTutorialSteps("terminal")
    const targets = steps.map((step) => step.targetId)
    expect(new Set(targets).size).toBe(targets.length)
    expect(targets[0]).toBe("tutorial-terminal-workspace")
    expect(targets.at(-1)).toBe("tutorial-terminal-finale")
    expect([...new Set(steps.map((step) => step.group))]).toEqual([
      "1 · O BÁSICO",
      "2 · A MASTER KEY",
      "3 · DIVIDINDO A TELA",
      "4 · AGENTES",
      "5 · DE OLHO NO AGENTE",
      "6 · AVANÇADO",
    ])
    for (const step of steps) {
      for (const value of [step.group, step.title, step.description, step.hint]) {
        if (value) expect(translateUi(value, "en")).not.toBe(value)
      }
      // Targets outside the opening view must stay listed while their state is closed.
      if (terminalTutorialVisualState(step.targetId) !== "workspace")
        expect(step.stateful).toBe(true)
    }
    for (const source of TERMINAL_TUTORIAL_SOURCES) {
      const imports = [...source.matchAll(/from "([^"]+)"/g)].map((match) => match[1])
      expect(
        imports.filter((path) => path?.includes("/services/") || path?.includes("/hooks/")),
      ).toEqual([
        ...(source.includes("remoteServerSetupInstructions")
          ? ["../services/remote-server-setup"]
          : []),
        ...(source.includes("useAgentAnimationFrame")
          ? ["../hooks/use-agent-animation-frame"]
          : []),
      ])
      expect(source).not.toContain("Bun.spawn")
      expect(source).not.toContain("node:fs")
      expect(source).not.toContain("node:child_process")
    }
  })

  test("covers the local Diffs and branch comparison workflows", () => {
    const steps = getTutorialSteps("git")
    expect(steps.slice(0, 28).map((step) => step.targetId)).toEqual([
      "tutorial-git-diffs-tab",
      "tutorial-git-repository",
      "tutorial-git-local-configuration",
      "tutorial-git-files",
      "tutorial-git-stage-toggle",
      "tutorial-git-mini-graph",
      "tutorial-git-open-graph",
      "tutorial-git-open-log",
      "tutorial-git-diff",
      "tutorial-git-diff-layout",
      "tutorial-git-actions",
      "tutorial-git-partial-stage",
      "tutorial-git-discard",
      "tutorial-git-terminal",
      "tutorial-git-navigation",
      "tutorial-git-shortcuts",
      "tutorial-git-compare-tab",
      "tutorial-git-compare-selectors",
      "tutorial-git-compare-project",
      "tutorial-git-compare-base",
      "tutorial-git-compare-compared",
      "tutorial-git-compare-range",
      "tutorial-git-compare-summary",
      "tutorial-git-compare-files",
      "tutorial-git-compare-diff",
      "tutorial-git-compare-layout",
      "tutorial-git-compare-navigation",
      "tutorial-git-compare-return",
    ])
    expect(new Set(steps.map((step) => step.targetId)).size).toBe(steps.length)
    expect(steps.filter((step) => step.hint).map((step) => step.targetId)).toEqual([
      "tutorial-git-local-configuration",
      "tutorial-git-open-graph",
      "tutorial-git-open-log",
      "tutorial-git-partial-stage",
      "tutorial-git-compare-project",
      "tutorial-git-compare-base",
      "tutorial-git-compare-compared",
    ])
    expect(steps.filter((step) => step.stateful).map((step) => step.targetId)).toEqual(
      steps.map((step) => step.targetId),
    )
    expect(steps.slice(28)).toEqual([...GIT_REMOTE_TUTORIAL_STEPS])
    for (const step of steps) {
      if (steps.indexOf(step) < 28) expect(GIT_TUTORIAL_SOURCE).toContain(step.targetId)
      for (const value of [step.group, step.title, step.description, step.hint]) {
        if (value) expect(translateUi(value, "en")).not.toBe(value)
      }
    }
    expect(GIT_TUTORIAL_SOURCE).not.toContain("loadGitComparisonContext")
    expect(GIT_TUTORIAL_SOURCE).not.toContain("loadGitBranchComparison")
  })

  test("covers every database panel and current batch workflow", () => {
    const targets = getTutorialSteps("database").map((step) => step.targetId)

    expect(new Set(targets).size).toBe(targets.length)
    expect(targets).toContain("tutorial-db-catalog")
    expect(targets).toContain("tutorial-db-grid")
    expect(targets).toContain("tutorial-db-inspector")
    expect(targets).toContain("tutorial-db-table-history")
    expect(targets).toContain("tutorial-db-table-tools")
    expect(targets).toContain("tutorial-db-selection")
    expect(targets).toContain("tutorial-db-export")
    expect(targets).toContain("tutorial-db-review")
    expect(targets).not.toContain("tutorial-db-empty")
  })

  test("keeps database scenes discoverable and free of live services", () => {
    expect(getTutorialSteps("database").every((step) => step.stateful)).toBe(true)
    for (const source of DATABASE_TUTORIAL_SOURCES) {
      expect(source).not.toContain("/services/")
      expect(source).not.toContain("/storage/")
      expect(source).not.toContain("Bun.spawn")
      expect(source).not.toContain("node:fs")
      expect(source).not.toContain("DatabaseConnectionModal")
      expect(source).not.toContain("DatabaseBatchExportModal")
    }
  })

  test("translates all database tutorial copy", () => {
    for (const step of getTutorialSteps("database")) {
      for (const value of [step.group, step.title, step.description, step.hint]) {
        if (!value) continue
        expect(translateUi(value, "en")).not.toBe(value)
      }
    }

    expect(translateUi("Selecionar várias linhas", "es")).toBe("Seleccionar varias filas")
    expect(translateUi("Exportar a seleção", "ja")).toBe("選択をエクスポート")
    expect(translateUi("DADOS · SELEÇÃO EM LOTE", "zh-CN")).toBe("数据 · 批量选择")
    expect(translateUi("Editar uma ou várias linhas", "ko")).toBe("한 행 또는 여러 행 편집")
  })

  test("reserves enough card height for word wrapping and wide glyphs", () => {
    expect(
      estimateTutorialTextHeight(
        "◇ [Alt+Space] iniciar/finalizar · [↑/↓] ajustar · [Esc] limpar",
        28,
        1,
        4,
      ),
    ).toBeGreaterThanOrEqual(3)
    expect(
      estimateTutorialTextHeight("◇ [Alt+Space] 开始/结束 · [↑/↓] 调整 · [Esc] 清除", 28, 1, 4),
    ).toBeGreaterThanOrEqual(2)
  })
})

// Tutorial metadata belongs to installed feature modules.
const { loadSourceFeature } = await import("../apps/cli/src/features/source-loader")
await loadSourceFeature("git")
await loadSourceFeature("http")
await loadSourceFeature("terminal")
await loadSourceFeature("runner")
