import { createTestRenderer } from "@opentui/core/testing"
import { createRoot, flushSync } from "@opentui/react"
import type { TerminalSession } from "../../packages/feature-terminal/src/model/sessions"
import { TerminalSidebar } from "../../packages/feature-terminal/src/ui/TerminalSidebar"

const session: TerminalSession = {
  id: "fixture-agent",
  sectionId: "fixture-agent",
  folderId: "terminal",
  row: 0,
  column: 0,
  kind: "custom",
  label: "Fixture",
  shortLabel: "Fixture",
  displayCommand: "fixture",
  command: ["fixture"],
  accent: "#ffffff",
  title: "Fixture",
  status: "running",
  pid: null,
  exitCode: null,
  startedAt: 0,
  agent: {
    key: "fixture-agent",
    label: "Fixture",
    profile: "claude",
    state: "idle",
    activity: null,
    taskTitle: "Synthetic agent task title scrolling through the sidebar",
  },
  agentIntegration: { providerId: "claude", transport: "hooks" },
}

if (typeof performance.measure !== "function") throw new Error("User Timing is unavailable")
const tui = await createTestRenderer({ width: 80, height: 24, useThread: false })
const root = createRoot(tui.renderer)
const setInterval = globalThis.setInterval
let tick: (() => void) | undefined
globalThis.setInterval = ((callback: () => void, delay: number) => {
  // Advance the sidebar clock directly so every tick can commit without waiting in real time.
  if (delay === 100) tick = callback
  return setInterval(callback, delay === 100 ? 60_000 : delay)
}) as typeof globalThis.setInterval
const noop = () => undefined

try {
  const initialMeasures = performance.getEntriesByType("measure").length
  flushSync(() =>
    root.render(
      <TerminalSidebar
        sessions={[session]}
        folders={[]}
        selectedFolder="terminal"
        activeSessionId={session.id}
        width={30}
        height={24}
        masterKey="Ctrl+B"
        onSelectFolder={noop}
        onActivate={noop}
        onActions={noop}
        onNew={noop}
      />,
    ),
  )
  await tui.flush()
  if (!tick) throw new Error("Agents sidebar did not schedule animation")
  const firstFrame = tui.captureCharFrame()
  if (!firstFrame.includes("Synthetic agent")) throw new Error("Missing synthetic agent title")
  for (let i = 0; i < 24; i += 1) flushSync(tick)
  await tui.flush()
  if (tui.captureCharFrame() === firstFrame) throw new Error("Agent title did not animate")

  const measures = performance.getEntriesByType("measure").length - initialMeasures
  const child = Bun.spawnSync([
    process.execPath,
    "--no-env-file",
    "--eval",
    "console.log(process.env.NODE_ENV)",
  ])
  if (child.exitCode !== 0) throw new Error(child.stderr.toString())
  console.log(JSON.stringify({ measures, childEnvironment: child.stdout.toString().trim() }))
} finally {
  flushSync(() => root.unmount())
  globalThis.setInterval = setInterval
  tui.renderer.destroy()
}
