import "./setup"
import { expect, test } from "bun:test"
import {
  CliRenderEvents,
  type EmbeddedTerminalRenderable,
  RGBA,
  type TerminalColors,
} from "@opentui/core"
import { useRenderer } from "@opentui/react"
import { testRender } from "@opentui/react/test-utils"
import { act, type ReactNode, useLayoutEffect, useState } from "react"
import { displayWidth } from "../../packages/core/src/i18n/index"
import { COLORS } from "../../packages/core/src/settings/theme"
import { useTerminalPalette } from "../../packages/feature-terminal/src/hooks/use-terminal-palette"
import type { TerminalSession } from "../../packages/feature-terminal/src/model/sessions"
import { TermAgentsPane } from "../../packages/feature-terminal/src/ui/TermAgentsPane"

test("metadata gaps use the agent color while tags and terminal keep their backgrounds", async () => {
  const initialColors = {
    palette: [null, "#876543"],
    defaultForeground: "#fefefe",
    defaultBackground: "#101112",
    cursorColor: null,
  } as TerminalColors
  const paletteResult = Promise.withResolvers<TerminalColors>()
  let requestedSize: number | undefined
  function HostPalette({ children }: { children: ReactNode }) {
    const renderer = useRenderer()
    useLayoutEffect(() => {
      const original = renderer.getPalette
      renderer.getPalette = (options) => {
        requestedSize = options?.size
        return paletteResult.promise
      }
      return () => {
        renderer.getPalette = original
      }
    }, [renderer])
    return children
  }
  const session: TerminalSession = {
    id: "test",
    sectionId: "section",
    folderId: "terminal",
    row: 0,
    column: 0,
    title: "test",
    status: "running",
    pid: 1,
    exitCode: null,
    startedAt: 1,
    agent: { key: "codex-test", label: "Codex", profile: "codex", state: "idle", activity: null },
    agentIntegration: { providerId: "codex", transport: "app-server" },
    agentLaunch: {
      providerId: "codex",
      transport: "app-server",
      remote: {
        profile: { id: "test", name: "Test", host: "synthetic-host" },
        workingDirectory: "/synthetic/app",
      },
    },
    kind: "shell",
    label: "test",
    shortLabel: "TTY",
    displayCommand: "sh",
    command: ["sh"],
    accent: "#ffffff",
  }
  let terminal: EmbeddedTerminalRenderable | undefined
  let setAgentColor: (color: string) => void = () => {}
  function PalettePane() {
    const palette = useTerminalPalette()
    const [agentColor, changeAgentColor] = useState<string>()
    setAgentColor = changeAgentColor
    return (
      <TermAgentsPane
        session={agentColor ? { ...session, agentColor } : session}
        active
        visible
        appearanceKey="test"
        paletteSequence={palette.sequence}
        terminalBackground={palette.backgroundColor}
        context={{
          directory: "/synthetic/app",
          projectName: "app",
          branch: "main",
          state: "dirty",
          changes: { additions: 8, deletions: 3, partial: false },
        }}
        syncStatus={{ kind: "synced", localPath: "/synthetic/local" }}
        layout={{
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          borderTop: false,
          borderLeft: false,
        }}
        onActivate={() => {}}
        onReady={(_, current) => {
          terminal = current
        }}
        onGone={() => {}}
        onInput={() => {}}
        onSendFiles={() => {}}
        onResize={() => {}}
      />
    )
  }
  const tui = await testRender(
    <HostPalette>
      <PalettePane />
    </HostPalette>,
    { width: 140, height: 4 },
  )
  const expectMetadataBackground = (background: string) => {
    const spans = tui.captureSpans().lines[0]?.spans ?? []
    const gap = spans.find((span) => !span.text.trim() && span.text.length > 4)
    expect(gap?.bg.toInts()).toEqual(RGBA.fromHex(background).toInts())
    expect(spans.find((span) => span.text.includes("Remoto"))?.bg.toInts()).toEqual(
      RGBA.fromHex(COLORS.databaseSelectionBg).toInts(),
    )
    for (const label of ["app", "main", "+8", "-3", "Enviar arquivos", "Sincronizado"])
      expect(spans.find((span) => span.text.includes(label))?.bg.toInts()).toEqual(
        RGBA.fromHex(COLORS.panelRaised).toInts(),
      )
    for (const kind of ["directory", "branch", "state", "upload", "sync"]) {
      const tag = tui.renderer.root.findDescendantById(`terminal-context-${kind}-test`)
      if (!tag) throw new Error(`Missing ${kind} tag`)
      let column = 0
      const gapBefore = spans.find((span) => {
        column += displayWidth(span.text)
        return column > tag.screenX - 1
      })
      expect(gapBefore?.bg.toInts()).toEqual(RGBA.fromHex(background).toInts())
    }
  }
  try {
    await act(async () => {
      paletteResult.resolve(initialColors)
      await paletteResult.promise
    })
    const current = terminal
    if (!current) throw new Error("Terminal did not mount")
    current.write("\u001b[31mR\u001b[0m \u001b[38;5;1mI\u001b[0m \u001b[38;2;9;8;7mT\u001b[0m D")
    await tui.renderOnce()
    expect(requestedSize).toBe(16)
    expect(tui.renderer.listenerCount(CliRenderEvents.PALETTE)).toBe(1)
    expect(
      tui
        .captureSpans()
        .lines[current.screenY]?.spans.find((span) => span.text.includes("R"))
        ?.fg.toInts(),
    ).toEqual(RGBA.fromHex("#876543").toInts())
    expectMetadataBackground("#101112")

    const colors = {
      palette: [null, "#123456"],
      defaultForeground: "#abcdef",
      defaultBackground: "#202122",
      cursorColor: null,
    } as TerminalColors
    act(() => tui.renderer.emit(CliRenderEvents.PALETTE, colors))
    await tui.renderOnce()

    const spans = tui.captureSpans().lines[current.screenY]?.spans ?? []
    const colorOf = (letter: string) => spans.find((span) => span.text.includes(letter))
    expect(colorOf("R")?.fg.toInts()).toEqual(RGBA.fromHex("#123456").toInts())
    expect(colorOf("I")?.fg.toInts()).toEqual(RGBA.fromHex("#123456").toInts())
    expect(colorOf("T")?.fg.toInts()).toEqual(RGBA.fromInts(9, 8, 7).toInts())
    expect(colorOf("D")?.fg.toInts()).toEqual(RGBA.fromHex("#abcdef").toInts())
    expect(colorOf("D")?.bg.toInts()).toEqual(RGBA.fromHex("#202122").toInts())
    expectMetadataBackground("#202122")
    await act(async () => setAgentColor("#F3C300"))
    await tui.renderOnce()
    expectMetadataBackground("#F3C300")
    await act(async () => setAgentColor("#875692"))
    await tui.renderOnce()
    expectMetadataBackground("#875692")
    act(() => tui.renderer.emit(CliRenderEvents.PALETTE, { ...colors, defaultBackground: null }))
    await tui.renderOnce()
    expectMetadataBackground("#875692")
    expect(
      tui
        .captureSpans()
        .lines[current.screenY]?.spans.find((span) => span.text.includes("D"))
        ?.bg.toInts(),
    ).toEqual(RGBA.fromHex("#202122").toInts())
    expect(terminal).toBe(current)
    expect(tui.renderer.listenerCount(CliRenderEvents.PALETTE)).toBe(1)
  } finally {
    act(() => tui.renderer.destroy())
    expect(tui.renderer.listenerCount(CliRenderEvents.PALETTE)).toBe(0)
  }
})

test("integrated agent startup covers the empty terminal with the shared loader", async () => {
  const session: TerminalSession = {
    id: "starting-agent",
    sectionId: "section",
    folderId: "terminal",
    row: 0,
    column: 0,
    title: "Codex",
    status: "starting",
    pid: null,
    exitCode: null,
    startedAt: 1,
    agent: null,
    kind: "custom",
    label: "Codex",
    shortLabel: "Codex",
    displayCommand: "codex --remote",
    command: ["codex"],
    accent: COLORS.terminal,
    agentLaunch: { providerId: "codex", transport: "app-server" },
  }
  const tui = await testRender(
    <TermAgentsPane
      session={session}
      active
      visible
      appearanceKey="test"
      paletteSequence=""
      layout={{
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        borderTop: false,
        borderLeft: false,
      }}
      onActivate={() => {}}
      onReady={() => {}}
      onGone={() => {}}
      onInput={() => {}}
      onResize={() => {}}
    />,
    { width: 48, height: 10 },
  )
  try {
    await tui.renderOnce()
    expect(tui.captureCharFrame()).toContain("Iniciando agente…")
    expect(
      tui.renderer.root.findDescendantById("terminal-pane-start-loader-starting-agent-pattern"),
    ).toBeDefined()
  } finally {
    act(() => tui.renderer.destroy())
  }
})
