import "./setup"
import { expect, test } from "bun:test"
import { readFileSync, unlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { Runner } from "../../packages/feature-runner/src/RunnerWorkspace"

test.each([false, true])(
  "Runner opens an empty directory and offers project selection (configured: %s)",
  async (configured) => {
    // This manifest belongs to tests/setup.ts, never to the opened user project.
    const manifest = join(process.env.TUIMINAL_WORKDIR!, "package.json")
    const original = readFileSync(manifest)
    unlinkSync(manifest)
    let tui: Awaited<ReturnType<typeof testRender>> | undefined
    try {
      if (configured)
        setToolShortcuts(
          "runner",
          validateShortcuts("runner", {
            workspace: { toggleProcessList: ["F8"], chooseProject: ["F7"] },
            "workspace-unavailable": { openProjectPicker: ["F9"], chooseProject: ["F6"] },
          }),
        )
      tui = await testRender(<Runner active />, { width: 120, height: 35 })
      for (let attempt = 0; attempt < 150; attempt += 1) {
        await act(async () => Bun.sleep(10))
        await tui.renderOnce()
        if (tui.captureCharFrame().includes("Nenhum projeto encontrado nesta pasta.")) break
      }
      expect(tui.captureCharFrame()).toContain("Nenhum projeto encontrado nesta pasta.")
      expect(tui.captureCharFrame()).toContain(
        configured ? "[F6] Escolher projeto" : "[N] Escolher projeto",
      )
      if (configured) {
        await act(async () => {
          await tui?.mockInput.pressKey("F8")
        })
        await tui.renderOnce()
        expect(tui.renderer.root.findDescendantById("runner-project-search")).toBeUndefined()
        await act(async () => {
          await tui?.mockInput.pressKey("F9")
        })
        await tui.renderOnce()
        expect(tui.renderer.root.findDescendantById("runner-project-search")).toBeDefined()
      }
    } finally {
      act(() => tui?.renderer.destroy())
      writeFileSync(manifest, original)
      setToolShortcuts("runner", getDefaultShortcuts("runner"))
    }
  },
)
