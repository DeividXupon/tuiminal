import "./setup"
import { afterEach, expect, test } from "bun:test"
import type { InputRenderable, SelectRenderable } from "@opentui/core"
import type { TestRendererSetup } from "@opentui/core/testing"
import { testRender } from "@opentui/react/test-utils"
import { act, useEffect, useRef } from "react"
import {
  getDefaultShortcuts,
  setToolShortcuts,
  validateShortcuts,
} from "../../packages/core/src/keyboard/bindings"
import { ShortcutScope, useShortcutKeyHandler } from "../../packages/core/src/keyboard/react"
import { InlineButton } from "../../packages/core/src/ui/InlineButton"
import { ShortcutText } from "../../packages/core/src/ui/ShortcutText"

let tui: TestRendererSetup | undefined

afterEach(() => {
  act(() => tui?.renderer.destroy())
  tui = undefined
  for (const tool of ["global", "git", "terminal"] as const)
    setToolShortcuts(tool, getDefaultShortcuts(tool))
})

async function key(name: string) {
  await act(async () => {
    tui?.mockInput.pressKey(name)
    if (name === "ESCAPE") await Bun.sleep(60)
  })
  await tui?.renderOnce()
}

function SelectControl({ onSelect }: { onSelect: (index: number) => void }) {
  const control = useRef<SelectRenderable | null>(null)
  const mapKey = useShortcutKeyHandler()
  useEffect(() => {
    control.current?.focus()
  }, [])
  return (
    <select
      id="semantic-select"
      ref={control}
      options={[
        { name: "First", description: "" },
        { name: "Second", description: "" },
        { name: "Third", description: "" },
      ]}
      height={5}
      onSelect={onSelect}
      onKeyDown={(event) => {
        // Native fallback already supplied a mapped view: mapping again must be safe.
        const mapped = mapKey(event)
        if (mapped.name === "unbound-shortcut") mapped.preventDefault()
      }}
    />
  )
}

test("swapped semantic directions and remapped Enter drive a native select exactly once", async () => {
  setToolShortcuts(
    "global",
    validateShortcuts("global", { common: { moveDown: ["Up"], moveUp: ["Down"] } }),
  )
  setToolShortcuts(
    "terminal",
    validateShortcuts("terminal", {
      "provider-picker": { selectProvider: "F6" },
    }),
  )
  const selected: number[] = []
  tui = await testRender(
    <ShortcutScope tool="terminal" context="provider-picker" rootId="semantic-select">
      <SelectControl onSelect={(index) => selected.push(index)} />
    </ShortcutScope>,
    { width: 80, height: 20 },
  )
  await tui.renderOnce()
  await key("ARROW_UP")
  await key("RETURN")
  expect(selected).toEqual([])
  await key("F6")
  expect(selected).toEqual([1])
  await key("ARROW_DOWN")
  await key("F6")
  expect(selected).toEqual([1, 0])
})

function InputControl({ onSubmit }: { onSubmit: (value: string) => void }) {
  const control = useRef<InputRenderable | null>(null)
  const mapKey = useShortcutKeyHandler()
  useEffect(() => {
    control.current?.focus()
  }, [])
  return (
    <input
      id="semantic-input"
      ref={control}
      onSubmit={() => onSubmit(control.current?.value ?? "")}
      onKeyDown={(event) => {
        const mapped = mapKey(event)
        if (mapped.name === "unbound-shortcut") mapped.preventDefault()
      }}
    />
  )
}

test("native input retains literal editing while semantic submit uses a swapped control key", async () => {
  setToolShortcuts(
    "terminal",
    validateShortcuts("terminal", { dialog: { confirm: "Esc", cancel: "Enter" } }),
  )
  const submitted: string[] = []
  tui = await testRender(
    <ShortcutScope tool="terminal" context="dialog" rootId="semantic-input">
      <InputControl onSubmit={(value) => submitted.push(value)} />
    </ShortcutScope>,
    { width: 80, height: 20 },
  )
  await tui.renderOnce()
  await act(async () => tui?.mockInput.typeText("cab"))
  await key("ARROW_LEFT")
  await key("BACKSPACE")
  await key("RETURN")
  expect(submitted).toEqual([])
  await key("ESCAPE")
  expect(submitted).toEqual(["cb"])
})

test("explicit shortcut references keep their owner and disabled actions omit only the hint", async () => {
  setToolShortcuts("global", validateShortcuts("global", { common: { focusSearch: null } }))
  setToolShortcuts(
    "git",
    validateShortcuts("git", {
      workspace: { toggleCompare: "F6" },
      compare: { refresh: "F7" },
    }),
  )
  tui = await testRender(
    <ShortcutScope tool="git" context="compare">
      <InlineButton
        label="Comparar"
        shortcutRef={{ tool: "git", context: "workspace", action: "toggleCompare" }}
        onPress={() => undefined}
      />
      <ShortcutText
        content="Filtrar"
        shortcutRef={{ tool: "git", context: "compare-branch-picker", action: "focusSearch" }}
      />
    </ShortcutScope>,
    { width: 80, height: 20 },
  )
  await tui.renderOnce()
  const frame = tui.captureCharFrame()
  expect(frame).toContain("[F6] Comparar")
  expect(frame).toContain("Filtrar")
  expect(frame).not.toContain("[/]")
  expect(frame).not.toContain("[F7]")
})
