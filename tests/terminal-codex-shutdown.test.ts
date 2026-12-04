import { expect, spyOn, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { startCodexAppServerTerminal } from "../packages/feature-terminal/src/services/codex-app-server"
import { unusedLoopbackPort } from "../packages/feature-terminal/src/services/codex-app-server-connection"
import * as executable from "../packages/feature-terminal/src/services/codex-executable"
import type { TermAgentsProcessHandle } from "../packages/feature-terminal/src/services/terminal"
import { stopAllTermAgentsProcesses } from "../packages/feature-terminal/src/services/terminal-resources"

async function until(predicate: () => boolean) {
  const deadline = Date.now() + 5_000
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error("Codex shutdown fixture did not settle")
    await Bun.sleep(10)
  }
}

test.skipIf(process.platform === "win32").each(["stubborn", "wrapper"])(
  "closing local Codex retires a %s server and allows the same conversation to reopen",
  async (mode) => {
    const root = mkdtempSync(join(tmpdir(), "tuiminal-codex-shutdown-"))
    const record = join(root, "processes.jsonl")
    const command = join(root, "codex")
    const handles: TermAgentsProcessHandle[] = []
    const unrelated = Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 1000)"], {
      stdout: "ignore",
      stderr: "ignore",
    })
    let executableSpy:
      | ReturnType<typeof spyOn<typeof executable, "resolveCodexExecutable">>
      | undefined
    try {
      const lockPort = await unusedLoopbackPort()
      writeFileSync(record, "")
      writeFileSync(
        command,
        [
          `#!${process.execPath}`,
          `import { codexShutdownFixture } from ${JSON.stringify(join(import.meta.dir, "fixtures/codex-shutdown-fixture.ts"))}`,
          `codexShutdownFixture(${JSON.stringify(mode)}, ${JSON.stringify(record)}, ${lockPort})`,
        ].join("\n"),
        { mode: 0o700 },
      )
      executableSpy = spyOn(executable, "resolveCodexExecutable").mockReturnValue(command)
      for (let cycle = 0; cycle < 2; cycle += 1) {
        let output = ""
        let ended = false
        const handle = await startCodexAppServerTerminal(
          {
            cwd: root,
            resumeThreadId: "fixture",
            onData: (data) => {
              output += new TextDecoder().decode(data)
            },
            onExit: () => {
              ended = true
            },
          },
          {
            onState() {},
            onActivity() {},
            onTitle() {},
            onUserMessage() {},
            onUserMessageHistory() {},
            onError() {},
          },
          AbortSignal.timeout(8_000),
        )
        handles.push(handle)
        await until(() => output.includes("CONVERSATION_"))
        expect(output).toContain("CONVERSATION_READY")
        expect(output).not.toContain("CONVERSATION_LOCKED")
        const started = Date.now()
        if (cycle === 0) await handle.stop()
        else await stopAllTermAgentsProcesses()
        await until(() => ended)
        expect(Date.now() - started).toBeLessThan(4_500)
        expect(() => process.kill(handle.pid, 0)).toThrow()
        expect(unrelated.exitCode).toBeNull()
      }
      for (const entry of readFileSync(record, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line))) {
        if (entry.kind !== "server") continue
        const listening = await fetch(`${entry.url.replace("ws:", "http:")}readyz`, {
          signal: AbortSignal.timeout(300),
        }).then(
          () => true,
          () => false,
        )
        expect(listening).toBe(false)
      }
    } finally {
      await Promise.allSettled(handles.map((handle) => handle.stop()))
      await stopAllTermAgentsProcesses().catch(() => undefined)
      unrelated.kill("SIGKILL")
      await unrelated.exited
      executableSpy?.mockRestore()
      rmSync(root, { recursive: true, force: true })
    }
  },
  20_000,
)
