import "./setup"
import { afterEach, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import { stringify } from "yaml"
import { getUiSettings, updateUiSettings } from "../../packages/core/src/settings/theme"
import { IssuesWorkspace } from "../../packages/feature-git/src/IssuesWorkspace"
import { PullRequestsWorkspace } from "../../packages/feature-git/src/PullRequestsWorkspace"
import { ISSUE_CONFIG_PATH } from "../../packages/feature-git/src/storage/issue/config"
import { PULL_REQUEST_CONFIG_PATH } from "../../packages/feature-git/src/storage/pr/config"
import { installBenchmarkGh } from "../../scripts/benchmarks/fake-gh"

let tui: TestRendererSetup | undefined
const cleanups: (() => void)[] = []

afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  for (const cleanup of cleanups.splice(0).reverse()) cleanup()
})

function node(id: string) {
  const target = tui?.renderer.root.findDescendantById(id)
  if (!target) throw new Error(`Missing ${id}:\n${tui?.captureCharFrame()}`)
  return target
}

function setFixtureConfig(path: string, position: string, mobilePosition: string) {
  const original = existsSync(path) ? readFileSync(path) : null
  cleanups.push(() => {
    if (original) writeFileSync(path, original)
    else rmSync(path, { force: true })
  })
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(
    path,
    stringify({
      version: 1,
      defaults: {
        preview: { open: false, position, mobilePosition, widthRatio: 0.4, mobileHeightRatio: 0.6 },
      },
      scope: { host: "github.com", repositories: ["team/repo"] },
    }),
  )
}

function useFakeGitHub() {
  const root = mkdtempSync(join(tmpdir(), "tuiminal-preview-test-"))
  cleanups.push(() => rmSync(root, { recursive: true, force: true }))
  const previous = process.env.TUIMINAL_GH_EXECUTABLE
  cleanups.push(() => {
    if (previous === undefined) delete process.env.TUIMINAL_GH_EXECUTABLE
    else process.env.TUIMINAL_GH_EXECUTABLE = previous
  })
  process.env.TUIMINAL_GH_EXECUTABLE = installBenchmarkGh(root)
}

async function waitFor(condition: () => unknown) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    await act(async () => Bun.sleep(10))
    await tui?.renderOnce()
    if (condition()) return
  }
  throw new Error(`Git preview settings fixture did not load:\n${tui?.captureCharFrame()}`)
}

test.each([
  ["pr", PullRequestsWorkspace, PULL_REQUEST_CONFIG_PATH, "inverted", "normal"],
  ["issue", IssuesWorkspace, ISSUE_CONFIG_PATH, "normal", "inverted"],
] as const)(
  "%s applies saved visibility, pane order, and ratios across resizes",
  async (kind, Workspace, path, position, mobilePosition) => {
    setFixtureConfig(path, position, mobilePosition)
    useFakeGitHub()
    const settings = getUiSettings()
    cleanups.push(() => updateUiSettings(settings))
    updateUiSettings({ layout: "compact" })
    tui = await act(async () => testRender(<Workspace active />, { width: 140, height: 36 }))
    const rowId = `git-${kind}-row-0`
    await waitFor(() => tui?.renderer.root.findDescendantById(rowId))
    const list = node(`git-${kind}-list-panel`)
    const preview = node(`git-${kind}-preview-panel`)
    expect(preview.visible).toBe(false)
    expect(list.width).toBe(140)

    await act(async () => tui?.mockInput.pressEnter())
    await tui.renderOnce()
    expect(preview.visible).toBe(true)
    expect(preview.width).toBe(56)
    expect(preview.screenX < list.screenX).toBe(position === "inverted")

    await act(async () => tui?.resize(90, 36))
    await tui.renderOnce()
    expect(node(preview.id)).toBe(preview)
    expect(node(list.id)).toBe(list)
    expect(preview.screenY < list.screenY).toBe(mobilePosition === "inverted")
    expect(preview.width).toBe(list.width)
    expect(Math.abs(preview.height - 0.6 * (preview.height + list.height))).toBeLessThan(1)

    await act(async () => tui?.mockInput.pressEscape())
    await waitFor(() => !preview.visible)
    expect(preview.visible).toBe(false)
    const row = node(rowId)
    await act(async () => tui?.mockMouse.click(row.screenX + 1, row.screenY))
    await tui.renderOnce()
    expect(preview.visible).toBe(true)
  },
)
