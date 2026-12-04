import "./setup"
import { afterEach, expect, test } from "bun:test"
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { InputRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import {
  getDefaultShortcuts,
  remapShortcutKey,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { GitViewer } from "../../packages/feature-git/src/GitFeatureWorkspace"
import { GitBaseWorkspace } from "../../packages/feature-git/src/GitWorkspace"
import { GitCompareBranchPicker } from "../../packages/feature-git/src/ui/base/GitCompareBranchPicker"

let tui: TestRendererSetup | undefined
const repositories: string[] = []
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  setToolShortcuts("git", getDefaultShortcuts("git"))
  setToolShortcuts("global", getDefaultShortcuts("global"))
  for (const repository of repositories.splice(0))
    rmSync(repository, { recursive: true, force: true })
})

async function settle(check: () => boolean) {
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    if (check()) return
  }
  throw new Error(`Git did not settle:\n${tui?.captureCharFrame()}`)
}

async function press(name: string) {
  await act(async () => {
    await tui?.mockInput.pressKey(name)
  })
  await tui?.renderOnce()
}

const frame = () => tui?.captureCharFrame() ?? ""
const focused = () => tui?.renderer.currentFocusedRenderable?.id

test.each(["c", "F6"])(
  "Git uses %s to toggle Diffs and Compare exactly once in both directions",
  async (key) => {
    setToolShortcuts("git", validateShortcuts("git", { workspace: { toggleCompare: [key] } }))
    tui = await testRender(<GitViewer active />, { width: 120, height: 32 })
    const hint = key.toUpperCase()
    await settle(() => frame().includes(`[${hint}] DIFFS`))
    await press(key)
    await settle(() => frame().includes(`[${hint}] COMPARAR`))
    expect(frame()).toContain(`[${hint}/Esc] Diffs`)
    if (key !== "c") {
      await press("c")
      expect(frame()).toContain(`[${hint}] COMPARAR`)
    }
    await press(key)
    await settle(() => frame().includes(`[${hint}] DIFFS`))
  },
)

test("a disabled Git toggle has no shortcut hint and retains mouse navigation", async () => {
  setToolShortcuts("git", validateShortcuts("git", { workspace: { toggleCompare: null } }))
  tui = await testRender(<GitViewer active />, { width: 120, height: 32 })
  await settle(() => frame().includes("DIFFS"))
  expect(frame()).not.toContain("[C] DIFFS")
  await press("c")
  expect(frame()).not.toContain("COMPARAR")
  const button = tui.renderer.root.findDescendantById("git-mode-compare")!
  await act(async () => tui!.mockMouse.click(button.screenX + 1, button.screenY))
  await settle(() => frame().includes("COMPARAR"))
  expect(frame()).toContain("[Esc] Diffs")
  await press("c")
  expect(frame()).toContain("COMPARAR")
  await act(async () => {
    tui!.mockInput.pressEscape()
    await Bun.sleep(60)
  })
  await settle(() => !frame().includes("COMPARAR"))
})

test("Git branch search shows its semantic binding and preserves literal slash input", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { focusSearch: "F6" } }))
  tui = await testRender(
    <GitCompareBranchPicker
      side="base"
      references={[]}
      selectedRef={null}
      onSelect={() => {}}
      onClose={() => {}}
    />,
    { width: 120, height: 32 },
  )
  await settle(() => focused() === "git-compare-branch-picker")
  expect(frame()).toContain("[F6] Filtrar")
  expect(frame()).not.toContain("[/] Filtrar")
  await press("/")
  expect(focused()).toBe("git-compare-branch-picker")
  await press("F6")
  expect(focused()).toBe("git-compare-branch-search")
  await act(async () => tui!.mockInput.typeText("feature/branch"))
  expect((tui.renderer.currentFocusedRenderable as InputRenderable).value).toBe("feature/branch")
})

test("Git palette owns configured search while workspace commands remain blocked", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { focusSearch: "F6" } }))
  setToolShortcuts(
    "git",
    validateShortcuts("git", {
      workspace: { toggleCompare: ["F6"] },
    }),
  )
  tui = await testRender(<GitViewer active />, { width: 120, height: 32 })
  await settle(() => frame().includes("[F6] DIFFS"))
  await press("?")
  await settle(() => focused() === "git-action-palette")
  expect(frame()).toContain("[F6] Buscar")
  expect(frame()).toContain("[F6] Comparar branches")
  await press("F6")
  expect(focused()).toBe("git-action-palette-search")
  expect(frame()).not.toContain("[F6] COMPARAR")
  await act(async () => tui!.mockInput.typeText("branch/name"))
  expect((tui.renderer.currentFocusedRenderable as InputRenderable).value).toBe("branch/name")
})

test("global search takes precedence over legacy diffs slash configuration", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { focusSearch: "F6" } }))
  setToolShortcuts("git", validateShortcuts("git", { diffs: { "/": ["F7"] } }))
  tui = await testRender(<GitViewer active />, { width: 120, height: 32 })
  await settle(() => frame().includes("[C] DIFFS"))
  await press("?")
  await settle(() => focused() === "git-action-palette")
  expect(frame()).toContain("[F6] Buscar")
  await press("F6")
  expect(focused()).toBe("git-action-palette-search")
})

function changedRepository() {
  const repository = mkdtempSync(join(tmpdir(), "tuiminal-semantic-git-"))
  repositories.push(repository)
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", repository])
  writeFileSync(join(repository, "fixture.txt"), "first\nsecond\nthird\n")
  execFileSync("git", ["-C", repository, "add", "fixture.txt"])
  execFileSync("git", [
    "-C",
    repository,
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.test",
    "commit",
    "--quiet",
    "-m",
    "fixture",
  ])
  writeFileSync(join(repository, "fixture.txt"), "FIRST\nsecond\nthird\n")
  return repository
}

test("Git history return and Diffs discard have independent semantic bindings", async () => {
  setToolShortcuts(
    "git",
    validateShortcuts("git", {
      diffs: { discardChanges: ["F6"] },
      history: { showDiffs: ["F7"] },
    }),
  )
  tui = await testRender(<GitBaseWorkspace active targetDirectory={changedRepository()} />, {
    width: 180,
    height: 34,
  })
  await settle(() => focused()?.startsWith("git-file-list-row-") ?? false)
  await press("o")
  await settle(() => frame().includes("HISTÓRICO DE COMMITS"))
  expect(frame()).toContain("[F7] Diff")
  await press("F6")
  expect(frame()).toContain("HISTÓRICO DE COMMITS")
  expect(tui.renderer.root.findDescendantById("git-discard-changes-modal")).toBeUndefined()
  await press("F7")
  await settle(() => !frame().includes("HISTÓRICO DE COMMITS"))
  await press("F6")
  await settle(() => Boolean(tui?.renderer.root.findDescendantById("git-discard-changes-modal")))
})

test("Git partial stage has independent start and granularity keys", async () => {
  setToolShortcuts(
    "git",
    validateShortcuts("git", {
      diffs: { startPartialStage: ["F6"] },
      "partial-stage": { toggleGranularity: ["F7"], apply: ["F8"] },
    }),
  )
  tui = await testRender(<GitBaseWorkspace active targetDirectory={changedRepository()} />, {
    width: 120,
    height: 34,
  })
  await settle(() => focused()?.startsWith("git-file-list-row-") ?? false)
  await act(async () => tui!.mockInput.pressEnter())
  await settle(() => focused() === "git-base-diff")
  await press("F6")
  await settle(() =>
    Boolean(tui?.renderer.root.findDescendantById("git-partial-stage-available-unstaged-hunk:0")),
  )
  expect(frame()).toContain("[F7] Modo: hunk")
  await press("F6")
  expect(frame()).toContain("[F7] Modo: hunk")
  await press("F7")
  expect(frame()).toContain("[F7] Modo: linha")
  await press("F8")
  await settle(() => !tui?.renderer.root.findDescendantById("git-partial-stage-split"))
  expect(tui.renderer.root.findDescendantById("git-command-console")).toBeDefined()
})

test("Git Compare preserves horizontal modifiers and supports separate configured keys", () => {
  setToolShortcuts("git", getDefaultShortcuts("git"))
  for (const name of ["h", "l", "left", "right"]) {
    const mapped = remapShortcutKey("git", "compare", { name, shift: true })
    expect(mapped.shift).toBe(true)
    expect(["h", "l", "left", "right"]).toContain(mapped.name)
  }
  setToolShortcuts(
    "git",
    validateShortcuts("git", { compare: { scrollLeft: ["F8"], scrollRight: ["F9"] } }),
  )
  expect(remapShortcutKey("git", "compare", { name: "f8", shift: false })).toMatchObject({
    name: "h",
    shift: true,
  })
  expect(remapShortcutKey("git", "compare", { name: "f9", shift: false })).toMatchObject({
    name: "l",
    shift: true,
  })
  expect(remapShortcutKey("git", "compare", { name: "l", shift: true }).name).toBe(
    "unbound-shortcut",
  )
})
