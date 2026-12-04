import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  codexResumeThreadsSnapshot,
  publishCodexResumeThreads,
  resetCodexResumeThreadsForTests,
} from "../packages/feature-terminal/src/model/codex-resume-threads"
import * as executable from "../packages/feature-terminal/src/services/codex-executable"
import {
  createCodexRelay,
  inspectUpstreamFrame,
} from "../packages/feature-terminal/src/services/codex-relay-observer"
import {
  loadCodexResumeThreadsPage,
  loadRemoteCodexResumeThreadsPage,
} from "../packages/feature-terminal/src/services/codex-resume"

const roots: string[] = []
let executableSpy: ReturnType<typeof spyOn<typeof executable, "resolveCodexExecutable">> | undefined
afterEach(() => {
  executableSpy?.mockRestore()
  executableSpy = undefined
  resetCodexResumeThreadsForTests()
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function fixture(mode = "success") {
  const root = mkdtempSync(join(tmpdir(), "tuiminal-codex-resume-"))
  roots.push(root)
  const requests = join(root, "requests.jsonl")
  const command = join(root, "codex")
  const setMode = (next: string) =>
    writeFileSync(
      command,
      [
        `#!${process.execPath}`,
        `import { startLocalResumeFixture } from ${JSON.stringify(join(import.meta.dir, "fixtures/codex-local-resume-fixture.ts"))}`,
        `startLocalResumeFixture(${JSON.stringify(next)}, ${JSON.stringify(requests)})`,
      ].join("\n"),
      { mode: 0o700 },
    )
  setMode(mode)
  executableSpy = spyOn(executable, "resolveCodexExecutable").mockReturnValue(command)
  return {
    root,
    setMode,
    readRequests: () =>
      readFileSync(requests, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line)),
  }
}

function cachedThreads() {
  const local = {
    id: "cached",
    title: "Cached local task",
    preview: "",
    lastResponse: "Previous local answer",
    cwd: "/synthetic/project",
    projectName: "project",
    gitBranch: "main",
    updatedAt: 1_000,
    state: "idle" as const,
  }
  publishCodexResumeThreads([local])
  publishCodexResumeThreads([{ ...local, remoteProfileId: "remote" }], "remote")
  return codexResumeThreadsSnapshot()
}

test.skipIf(process.platform === "win32")(
  "local Codex lists every model provider across pages while retaining remote rows",
  async () => {
    const { root, readRequests } = fixture()
    cachedThreads()
    const page = await loadCodexResumeThreadsPage(root, AbortSignal.timeout(5_000), {
      limit: 12,
      collect: true,
    })
    expect(page.threads.map(({ id }) => id)).toEqual(["local-current", "local-previous"])
    expect(page.hasMore).toBe(false)
    expect(codexResumeThreadsSnapshot().map(({ id }) => id)).toEqual([
      "local-current",
      "local-previous",
      "cached",
    ])
    expect(codexResumeThreadsSnapshot().at(-1)?.remoteProfileId).toBe("remote")
    const lists = readRequests().filter(({ method }) => method === "thread/list")
    expect(lists).toHaveLength(2)
    for (const { params } of lists) {
      expect(params.modelProviders).toEqual([])
      expect(params).not.toHaveProperty("cwd")
    }
  },
)

test.skipIf(process.platform === "win32").each(["initialize", "thread/list", "malformed"])(
  "local Codex %s failure rejects the query and preserves both cached origins",
  async (mode) => {
    const { root, readRequests, setMode } = fixture(mode)
    const cached = cachedThreads()
    await expect(loadCodexResumeThreadsPage(root, AbortSignal.timeout(5_000))).rejects.toThrow()
    expect(codexResumeThreadsSnapshot()).toEqual(cached)
    if (mode === "initialize")
      expect(readRequests().map(({ method }) => method)).toEqual(["initialize"])
    setMode("success")
    const retried = await loadCodexResumeThreadsPage(root, AbortSignal.timeout(5_000), {
      collect: true,
    })
    expect(retried.threads.map(({ id }) => id)).toEqual(["local-current", "local-previous"])
    expect(codexResumeThreadsSnapshot().filter(({ remoteProfileId }) => remoteProfileId)).toEqual(
      cached.filter(({ remoteProfileId }) => remoteProfileId),
    )
  },
)

test.skipIf(process.platform === "win32")(
  "local Codex publishes indexed recents and subsequent pages without waiting for rollout scans",
  async () => {
    const { root, readRequests } = fixture("slow-scan")
    cachedThreads()
    const first = await loadCodexResumeThreadsPage(root, AbortSignal.timeout(5_000))
    expect(first.threads.map(({ id }) => id)).toEqual(["local-current"])
    expect(first.hasMore).toBe(true)
    expect(codexResumeThreadsSnapshot().map(({ id }) => id)).toEqual(["local-current", "cached"])
    const second = await loadCodexResumeThreadsPage(root, AbortSignal.timeout(5_000), {
      cursor: first.nextCursor,
      append: true,
    })
    expect(second.threads.map(({ id }) => id)).toEqual(["local-previous"])
    expect(second.hasMore).toBe(false)
    expect(codexResumeThreadsSnapshot().map(({ id }) => id)).toEqual([
      "local-current",
      "local-previous",
      "cached",
    ])
    const lists = readRequests().filter(({ method }) => method === "thread/list")
    expect(lists.map(({ params }) => params.useStateDbOnly)).toEqual([true, true])
    expect(lists.map(({ params }) => params.cursor)).toEqual([null, first.nextCursor])
  },
)

test.skipIf(process.platform === "win32")(
  "explicit local Codex searches allow metadata repair across all collected pages",
  async () => {
    const { root, readRequests } = fixture()
    const page = await loadCodexResumeThreadsPage(root, AbortSignal.timeout(5_000), {
      limit: 120,
      collect: true,
      refreshMetadata: true,
    })
    expect(page.threads.map(({ id }) => id)).toEqual(["local-current", "local-previous"])
    const lists = readRequests().filter(({ method }) => method === "thread/list")
    expect(lists).toHaveLength(2)
    for (const { params } of lists) expect(params).not.toHaveProperty("useStateDbOnly")
  },
)

test
  .skipIf(process.platform === "win32")
  .each(["index-unavailable", "empty-index", "unsupported-index"])(
  "local Codex falls back on one connection when its index is %s",
  async (mode) => {
    const { root, readRequests } = fixture(mode)
    const page = await loadCodexResumeThreadsPage(root, AbortSignal.timeout(5_000), {
      collect: true,
    })
    expect(page.threads.map(({ id }) => id)).toEqual(["local-current", "local-previous"])
    expect(page.hasMore).toBe(false)
    const requests = readRequests()
    expect(requests.filter(({ method }) => method === "initialize")).toHaveLength(1)
    const lists = requests.filter(({ method }) => method === "thread/list")
    expect(lists.map(({ params }) => params.useStateDbOnly)).toEqual([true, undefined, undefined])
    expect(lists.map(({ params }) => params.cursor)).toEqual([null, null, "1"])
  },
)

test.each(["initialize", "thread/list"])(
  "remote Codex %s failures preserve both origins and allow a fresh query",
  async (method) => {
    const root = mkdtempSync(join(tmpdir(), "tuiminal-remote-resume-"))
    roots.push(root)
    const requests = join(root, "requests.jsonl")
    const cached = cachedThreads()
    const profile = { id: "remote", name: "Remote", host: "synthetic" }
    const query = (failed: boolean) =>
      loadRemoteCodexResumeThreadsPage(profile, AbortSignal.timeout(5_000), {
        executable: [
          process.execPath,
          join(import.meta.dir, "fixtures/codex-proxy-fixture.ts"),
          failed && method === "thread/list" ? "resume-error" : "resume",
          JSON.stringify(
            failed && method === "initialize"
              ? { error: { code: -32603, message: "Unavailable" } }
              : { result: {} },
          ),
          requests,
        ],
      })
    await expect(query(true)).rejects.toThrow()
    expect(codexResumeThreadsSnapshot()).toEqual(cached)
    const page = await query(false)
    expect(page.threads.map(({ id }) => id)).toEqual(["remote-1"])
    expect(codexResumeThreadsSnapshot().filter(({ remoteProfileId }) => !remoteProfileId)).toEqual(
      cached.filter(({ remoteProfileId }) => !remoteProfileId),
    )
    const lists = readFileSync(requests, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))
      .filter(({ method: requested }) => requested === "thread/list")
    expect(lists.length).toBeGreaterThan(0)
    for (const { params } of lists) expect(params.modelProviders).toEqual([])
  },
)

test.each([undefined, "remote"])(
  "an integrated Codex list failure preserves cached rows for origin %s and stays internal",
  (origin) => {
    const cached = cachedThreads()
    const relay = createCodexRelay(origin ? { id: origin, name: "Remote" } : undefined)
    relay.resumeRequestIds.add("owned-request")
    const consumed = inspectUpstreamFrame(
      JSON.stringify({ id: "owned-request", error: { code: -32603, message: "Unavailable" } }),
      relay,
      {
        onActivity() {},
        onState() {},
        onTitle() {},
        onUserMessage() {},
        onUserMessageHistory() {},
        onError() {},
      },
      1,
    )
    expect(consumed).toBe(true)
    expect(codexResumeThreadsSnapshot()).toEqual(cached)
  },
)
