import "./setup"
import { afterEach, expect, test } from "bun:test"
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import { App } from "../../apps/cli/src/App"
import { getUiSettings, updateUiSettings } from "../../packages/core/src/settings/theme"
import { GIT_LAUNCH_DIRECTORY } from "../../packages/feature-git/src/services/git"
import {
  selectedLocalGitRoot,
  setSelectedLocalGitRoot,
} from "../../packages/feature-git/src/services/local-target-selection"

let tui: TestRendererSetup | undefined
let repository: string | undefined
const settings = getUiSettings()
const originalRoot = selectedLocalGitRoot()
const onlyTab = process.env.TUIMINAL_ONLY_TAB
const ghExecutable = process.env.TUIMINAL_GH_EXECUTABLE
const projectRoots = process.env.TUIMINAL_PROJECT_ROOTS
const warnings: string[] = []
function recordWarning(warning: Error) {
  if (warning.name === "MaxListenersExceededWarning") warnings.push(warning.message)
}

afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  process.off("warning", recordWarning)
  warnings.length = 0
  updateUiSettings(settings)
  setSelectedLocalGitRoot(originalRoot)
  if (onlyTab === undefined) delete process.env.TUIMINAL_ONLY_TAB
  else process.env.TUIMINAL_ONLY_TAB = onlyTab
  if (ghExecutable === undefined) delete process.env.TUIMINAL_GH_EXECUTABLE
  else process.env.TUIMINAL_GH_EXECUTABLE = ghExecutable
  if (projectRoots === undefined) delete process.env.TUIMINAL_PROJECT_ROOTS
  else process.env.TUIMINAL_PROJECT_ROOTS = projectRoots
  if (repository) rmSync(repository, { recursive: true, force: true })
  repository = undefined
})

async function settle(check: () => boolean) {
  for (let attempt = 0; attempt < 200; attempt++) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    if (check()) return
  }
  throw new Error(`Git did not settle:\n${tui?.captureCharFrame()}`)
}

const find = (id: string) => tui?.renderer.root.findDescendantById(id)
function mountedTui() {
  if (!tui) throw new Error("TUI not mounted")
  return tui
}
const count = () => mountedTui().renderer.keyInput.listenerCount("keypress")

async function key(name: string, options: { ctrl?: boolean } = {}) {
  await act(async () => {
    mountedTui().mockInput.pressKey(name, options)
    if (name === "ESCAPE") await Bun.sleep(60)
  })
  await mountedTui().renderOnce()
}

async function click(id: string) {
  const target = find(id)
  if (!target) throw new Error(`Missing ${id}`)
  await act(async () => mountedTui().mockMouse.click(target.screenX + 1, target.screenY))
  await mountedTui().renderOnce()
}

test("opening outside Git ignores old profiles and lets the user pick a project for the session", async () => {
  repository = mkdtempSync(join(tmpdir(), "tuiminal-git-launch-picker-"))
  const project = join(repository, "session-project")
  execFileSync("git", ["init", "-q", "-b", "session-branch", project])
  writeFileSync(join(project, "session-fixture.txt"), "synthetic change\n")
  setSelectedLocalGitRoot(null)
  process.env.TUIMINAL_PROJECT_ROOTS = repository
  process.env.TUIMINAL_ONLY_TAB = "git"
  process.env.TUIMINAL_GH_EXECUTABLE = join(repository, "missing-gh")
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  const configHome = process.env.XDG_CONFIG_HOME
  if (!configHome) throw new Error("Missing isolated test configuration")
  const configDirectory = join(configHome, "tuiminal")
  const legacyPath = join(configDirectory, "git-diffs.json")
  const original = existsSync(legacyPath) ? readFileSync(legacyPath) : null
  const legacy = JSON.stringify({
    version: 1,
    profiles: { [GIT_LAUNCH_DIRECTORY]: { repositoryRoot: project } },
  })
  mkdirSync(configDirectory, { recursive: true })
  writeFileSync(legacyPath, legacy)

  try {
    tui = await testRender(<App />, { width: 120, height: 32 })
    await settle(() => Boolean(find("git-empty-choose-project")))
    expect(tui.captureCharFrame()).toContain("Nenhum repositório Git encontrado")
    expect(tui.captureCharFrame()).toContain(GIT_LAUNCH_DIRECTORY)

    await click("git-empty-choose-project")
    await settle(() => Boolean(find("git-configuration-local-project")))
    await click("git-configuration-local-project")
    await settle(() => tui?.captureCharFrame().includes("session-project") ?? false)
    await key("RETURN")
    await settle(() => !find("git-local-target-picker"))
    await key("ESCAPE")
    if (find("configuration-modal")) await key("ESCAPE")

    await settle(() => Boolean(find("git-file-list-row-0")))
    expect(tui.captureCharFrame()).toContain("session-branch")
    expect(tui.captureCharFrame()).toContain("session-fixture.txt")
    expect(readFileSync(legacyPath, "utf8")).toBe(legacy)
  } finally {
    if (original) writeFileSync(legacyPath, original)
    else rmSync(legacyPath, { force: true })
  }
})

test("isolated Git releases keyboard listeners across Compare, settings and project pickers", async () => {
  repository = mkdtempSync(join(tmpdir(), "tuiminal-git-keyboard-"))
  execFileSync("git", ["init", "-q", "-b", "main", repository])
  writeFileSync(join(repository, "fixture.txt"), "synthetic change\n")
  setSelectedLocalGitRoot(repository)
  process.env.TUIMINAL_ONLY_TAB = "git"
  process.env.TUIMINAL_GH_EXECUTABLE = join(repository, "missing-gh")
  updateUiSettings({ layout: "compact", language: "pt-BR" })
  process.on("warning", recordWarning)
  tui = await testRender(<App />, { width: 120, height: 32 })
  await settle(() => Boolean(find("git-file-list-row-0")))
  const initial = count()
  expect(initial).toBeLessThanOrEqual(10)
  for (let cycle = 0; cycle < 3; cycle++) {
    if (cycle > 0) {
      await key("c")
      await settle(() => mountedTui().captureCharFrame().includes("BRANCH BASE"))
      expect(count()).toBeLessThanOrEqual(10)
      await key("ESCAPE")
      await settle(() => mountedTui().captureCharFrame().includes("[C] DIFFS"))
    }
    const fileRow = find("git-file-list-row-0")
    await key("p", { ctrl: true })
    await settle(() => Boolean(find("git-configuration-local-project")))
    const project = find("git-configuration-local-project")
    if (!project) throw new Error("Missing local project control")
    await act(async () => mountedTui().mockMouse.click(project.screenX + 1, project.screenY))
    await settle(() => Boolean(find("git-local-target-list")))
    expect(count()).toBeLessThanOrEqual(10)
    await key("/")
    await settle(
      () => mountedTui().renderer.currentFocusedRenderable?.id === "git-local-target-search",
    )
    await key("ESCAPE")
    await settle(
      () => mountedTui().renderer.currentFocusedRenderable?.id === "git-local-target-list",
    )
    await key("ESCAPE")
    await settle(() => !find("git-local-target-picker"))
    await key("ESCAPE")
    await key("ESCAPE")
    await settle(() => !find("configuration-modal"))
    expect(count()).toBe(initial)
    expect(find("git-file-list-row-0")).toBe(fileRow)
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("git-file-list-row-0")
  }
  expect(warnings).toEqual([])
}, 15_000)
