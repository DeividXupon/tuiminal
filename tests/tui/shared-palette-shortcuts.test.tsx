import "./setup"
import { afterEach, expect, test } from "bun:test"
import type { InputRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act } from "react"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { ShortcutScope } from "../../packages/core/src/keyboard/react"
import { ActionPalette } from "../../packages/core/src/ui/ActionPalette"
import { DirectionalButton } from "../../packages/core/src/ui/DirectionalButton"

let tui: TestRendererSetup | undefined
afterEach(async () => {
  await act(async () => tui?.renderer.destroy())
  tui = undefined
  for (const tool of ["global", "database", "runner"] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

async function press(key: string) {
  await act(async () => {
    tui?.mockInput.pressKey(key)
    if (key === "ESCAPE") await Bun.sleep(60)
  })
  await tui?.renderOnce()
}

test.each(["database", "runner"] as const)(
  "%s palette uses global search and help keys independently of its enclosing context",
  async (tool) => {
    setToolShortcuts(
      tool,
      validateShortcuts(tool, {
        [tool === "database" ? "query" : "workspace"]: { back: ["F6", "Esc"] },
      }),
    )
    setToolShortcuts(
      "global",
      validateShortcuts("global", {
        common: { focusSearch: "F6", openActions: "F7" },
      }),
    )
    let closes = 0
    tui = await testRender(
      <ShortcutScope tool={tool} context={tool === "database" ? "query" : "workspace"}>
        <ActionPalette
          id="shared-search-palette"
          title="Ações"
          accent="#ffffff"
          width={100}
          height={30}
          tags={{}}
          actions={[
            { id: "one", label: "One", description: "First action", shortcut: "[O]", tags: [] },
          ]}
          onRun={() => {}}
          onClose={() => {
            closes++
          }}
        />
      </ShortcutScope>,
      { width: 100, height: 30 },
    )
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("[F6] Buscar")
    await press("/")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("shared-search-palette")
    await press("?")
    expect(closes).toBe(0)
    await press("F6")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("shared-search-palette-search")
    await act(async () => tui!.mockInput.typeText("afzv/?"))
    expect((tui.renderer.currentFocusedRenderable as InputRenderable).value).toBe("afzv/?")
    await press("F6")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("shared-search-palette-search")
    await press("F7")
    expect(closes).toBe(0)
    await press("ESCAPE")
    expect(tui.renderer.currentFocusedRenderable?.id).toBe("shared-search-palette")
    await press("F7")
    expect(closes).toBe(1)
  },
)

test("directional button hints use global tab keys even when parent letters mean other actions", async () => {
  setToolShortcuts(
    "global",
    validateShortcuts("global", {
      common: { previousTab: "F6", nextTab: "F7", previousNestedTab: "F8", nextNestedTab: "F9" },
    }),
  )
  let clicks = 0
  tui = await testRender(
    <ShortcutScope tool="runner" context="workspace">
      <box flexDirection="row">
        <DirectionalButton
          id="common-previous"
          direction={-1}
          onPress={() => {
            clicks++
          }}
        />
        <DirectionalButton direction={1} onPress={() => {}} />
        <DirectionalButton direction={-1} level="nested" onPress={() => {}} />
        <DirectionalButton direction={1} level="nested" onPress={() => {}} />
      </box>
    </ShortcutScope>,
    { width: 100, height: 10 },
  )
  await tui.renderOnce()
  const frame = tui.captureCharFrame()
  for (const hint of ["[F6←]", "[F7→]", "[F8←]", "[F9→]"]) expect(frame).toContain(hint)
  const button = tui.renderer.root.findDescendantById("common-previous")!
  await act(async () => tui!.mockMouse.click(button.screenX + 1, button.screenY))
  expect(clicks).toBe(1)
})

test.each([false, true])(
  "palette owns four-direction and page navigation (remapped=%s)",
  async (remapped) => {
    if (remapped)
      setToolShortcuts(
        "global",
        validateShortcuts("global", {
          common: {
            moveUp: "F6",
            moveDown: "F7",
            moveLeft: "F8",
            moveRight: "F9",
            previousPage: "F11",
            nextPage: "F12",
          },
        }),
      )
    const selected: string[] = []
    tui = await testRender(
      <ShortcutScope tool="database" context="query">
        <ActionPalette
          id="navigation-palette"
          title="Ações"
          accent="#ffffff"
          width={120}
          height={24}
          tags={{}}
          actions={Array.from({ length: 30 }, (_, index) => ({
            id: String(index),
            label: `Item ${index}`,
            description: "fixture",
            shortcut: "",
            tags: [],
          }))}
          side={[
            {
              id: "side",
              title: "Projetos",
              emptyText: "Nenhum resultado.",
              items: [{ id: "side-item", label: "Projeto" }],
              onSelect: (id) => selected.push(id),
            },
          ]}
          onRun={(id) => selected.push(id)}
          onClose={() => {}}
        />
      </ShortcutScope>,
      { width: 120, height: 24 },
    )
    await tui.renderOnce()
    await press(remapped ? "F7" : "j")
    await press("RETURN")
    expect(selected.pop()).toBe("1")
    await press(remapped ? "F6" : "ARROW_UP")
    await press("RETURN")
    expect(selected.pop()).toBe("0")
    await press(remapped ? "F9" : "l")
    await press("RETURN")
    expect(selected.pop()).toBe("side-item")
    await press(remapped ? "F8" : "ARROW_LEFT")
    await press(remapped ? "F12" : "\u001b[6~")
    await press("RETURN")
    expect(Number(selected.pop())).toBeGreaterThan(1)
    await press(remapped ? "F11" : "\u001b[5~")
    await press("RETURN")
    expect(selected.pop()).toBe("0")
    if (remapped) {
      await press("j")
      await press("ARROW_DOWN")
      await press("RETURN")
      expect(selected.pop()).toBe("0")
    } else {
      await press("ARROW_DOWN")
      await press("k")
      await press("ARROW_RIGHT")
      await press("h")
      await press("RETURN")
      expect(selected.pop()).toBe("0")
    }
    await press("/")
    await act(async () => tui!.mockInput.typeText("hjkl"))
    expect((tui.renderer.currentFocusedRenderable as InputRenderable).value).toBe("hjkl")
  },
)
