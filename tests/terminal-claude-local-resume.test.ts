import { afterEach, expect, spyOn, test } from "bun:test"
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  claudeResumeThreadsSnapshot,
  publishClaudeResumeThreads,
  resetClaudeResumeThreadsForTests,
} from "../packages/feature-terminal/src/model/claude-resume-threads"
import {
  claudeLoadMoreTasks,
  initialSources,
} from "../packages/feature-terminal/src/services/agent-resume-pages"
import * as executable from "../packages/feature-terminal/src/services/claude-executable"
import { loadLocalClaudeResumeThreadsPage } from "../packages/feature-terminal/src/services/claude-local-resume"
import * as store from "../packages/feature-terminal/src/services/claude-resume-store"

let root: string | undefined
let resolver: ReturnType<typeof spyOn> | undefined
let storedThreads: ReturnType<typeof spyOn> | undefined
afterEach(() => {
  resolver?.mockRestore()
  resolver = undefined
  storedThreads?.mockRestore()
  storedThreads = undefined
  resetClaudeResumeThreadsForTests()
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

function fakeClaude(output: string, exitCode = 0, beforeOutput = "") {
  root ??= mkdtempSync(join(tmpdir(), "tuiminal-claude-local-search-"))
  const path = join(root, "claude")
  writeFileSync(
    path,
    `#!${process.execPath}\n
if (JSON.stringify(process.argv.slice(2)) !== JSON.stringify(["agents", "--json", "--all"])) process.exit(9)
${beforeOutput}
await Bun.write(Bun.stdout, ${JSON.stringify(output)})
process.exit(${exitCode})
`,
  )
  chmodSync(path, 0o700)
  resolver ??= spyOn(executable, "resolveClaudeExecutable")
  resolver.mockReturnValue(path)
}

const session = {
  kind: "background",
  id: "synthetic",
  sessionId: "00000000-0000-4000-8000-000000000001",
  cwd: "/synthetic/external",
  name: "External Claude session",
  startedAt: 100,
  state: "done",
}
const cached = {
  id: "00000000-0000-4000-8000-000000000002",
  title: "Known foreground session",
  cwd: "/synthetic/known",
  preview: "",
  lastResponse: "",
  projectName: "known",
  gitBranch: "",
  updatedAt: 1,
  state: "idle" as const,
}

test.skipIf(process.platform === "win32")(
  "explicit local Claude search keeps paging the official roster beyond the first twelve rows",
  async () => {
    fakeClaude(
      JSON.stringify(
        Array.from({ length: 25 }, (_, index) => ({
          ...session,
          id: `synthetic-${index}`,
          sessionId: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
          startedAt: 100 + index,
        })),
      ),
    )
    const pages = initialSources()
    pages["claude:remote"].hasMore = false
    await Promise.all(
      claudeLoadMoreTasks(
        pages,
        undefined,
        new AbortController().signal,
        24,
        (key, page) => {
          pages[key] = { ...pages[key], ...page }
        },
        true,
      ),
    )
    expect(claudeResumeThreadsSnapshot()).toHaveLength(25)
    expect(pages["claude:local"].hasMore).toBe(true)
  },
)

test.skipIf(process.platform === "win32")(
  "local Claude queries its official CLI and merges sessions missing from Tuiminal's index",
  async () => {
    publishClaudeResumeThreads([cached, { ...cached, remoteProfileId: "synthetic-remote" }])
    fakeClaude(JSON.stringify([session]))
    const page = await loadLocalClaudeResumeThreadsPage(new AbortController().signal)
    expect(page.threads.map((thread) => thread.id)).toEqual([session.sessionId, cached.id])
    expect(page.threads[0]).toMatchObject({ title: session.name, cwd: session.cwd })
    expect(page.threads.every((thread) => thread.remoteProfileId === undefined)).toBe(true)
    expect(
      claudeResumeThreadsSnapshot().some((thread) => thread.remoteProfileId === "synthetic-remote"),
    ).toBe(true)
  },
)

test.skipIf(process.platform === "win32")(
  "local Claude reports failure without replacing cached sessions",
  async () => {
    publishClaudeResumeThreads([cached])
    fakeClaude("unavailable", 1)
    await expect(loadLocalClaudeResumeThreadsPage(new AbortController().signal)).rejects.toThrow()
    expect(claudeResumeThreadsSnapshot()).toEqual([cached])
  },
)

test.skipIf(process.platform === "win32")(
  "malformed official roster is a failure, not an empty successful search",
  async () => {
    publishClaudeResumeThreads([cached])
    fakeClaude("{}")
    await expect(loadLocalClaudeResumeThreadsPage(new AbortController().signal)).rejects.toThrow()
    expect(claudeResumeThreadsSnapshot()).toEqual([cached])
  },
)

test("cancelled local Claude search cannot publish over cached sessions", async () => {
  publishClaudeResumeThreads([cached])
  resolver = spyOn(executable, "resolveClaudeExecutable").mockReturnValue("synthetic-must-not-run")
  await expect(loadLocalClaudeResumeThreadsPage(AbortSignal.abort())).rejects.toThrow()
  expect(claudeResumeThreadsSnapshot()).toEqual([cached])
})

test.skipIf(process.platform === "win32")(
  "local Claude accepts a roster larger than 64 KiB while retaining only 120 summaries",
  async () => {
    const output = JSON.stringify(
      Array.from({ length: 130 }, (_, index) => ({
        ...session,
        id: `synthetic-${index}`,
        sessionId: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        cwd: `/synthetic/${"project/".repeat(64)}`,
        name: index === 129 ? "tts" : `Conversation ${index}`,
        startedAt: index + 100,
      })),
    )
    expect(Buffer.byteLength(output)).toBeGreaterThan(64 * 1024)
    fakeClaude(output)
    const page = await loadLocalClaudeResumeThreadsPage(new AbortController().signal, 120)
    expect(page.threads).toHaveLength(120)
    expect(page.threads[0]?.title).toBe("tts")
    expect(page.hasMore).toBe(false)
    expect(claudeResumeThreadsSnapshot()).toHaveLength(120)
  },
)

test.skipIf(process.platform === "win32")(
  "slow Claude discovery publishes stored matches immediately, stops within budget and can retry",
  async () => {
    const tts = { ...cached, title: "tts" }
    storedThreads = spyOn(store, "loadClaudeResumeThreads").mockReturnValue([tts])
    fakeClaude("[]", 0, 'process.on("SIGTERM", () => {}); await Bun.sleep(4_500)')
    const started = performance.now()
    const loading = loadLocalClaudeResumeThreadsPage(new AbortController().signal, 120)
    expect(claudeResumeThreadsSnapshot()).toEqual([tts])
    await expect(loading).rejects.toThrow()
    expect(performance.now() - started).toBeLessThan(4_000)
    expect(claudeResumeThreadsSnapshot()).toEqual([tts])

    fakeClaude(JSON.stringify([session]))
    const retried = await loadLocalClaudeResumeThreadsPage(new AbortController().signal, 120)
    expect(retried.threads.map((thread) => thread.id)).toEqual([session.sessionId, tts.id])
  },
  6_000,
)

test.skipIf(process.platform === "win32")(
  "oversized local Claude output remains bounded and preserves known matches",
  async () => {
    publishClaudeResumeThreads([cached])
    fakeClaude(JSON.stringify([{ ...session, extra: "x".repeat(1024 * 1024) }]))
    await expect(loadLocalClaudeResumeThreadsPage(new AbortController().signal)).rejects.toThrow()
    expect(claudeResumeThreadsSnapshot()).toEqual([cached])
  },
)
