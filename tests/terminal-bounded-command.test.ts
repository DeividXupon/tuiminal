import { expect, test } from "bun:test"
import {
  readBoundedText,
  runBoundedCommand,
} from "../packages/feature-terminal/src/services/bounded-command"

test("command output limits remain small unless the caller requests a larger stdout budget", async () => {
  const command = [
    process.execPath,
    "-e",
    'await Bun.write(Bun.stdout, "x".repeat(96 * 1024)); await Bun.write(Bun.stderr, "e".repeat(96 * 1024))',
  ]
  const defaults = await runBoundedCommand(command, AbortSignal.timeout(2_000))
  expect(defaults.exitCode).toBe(0)
  expect(defaults.stdout.length).toBe(64 * 1024)
  expect(defaults.stderr.length).toBe(64 * 1024)
  const larger = await runBoundedCommand(command, AbortSignal.timeout(2_000), undefined, {
    maximumStdoutBytes: 128 * 1024,
  })
  expect(larger.exitCode).toBe(0)
  expect(larger.stdout.length).toBe(96 * 1024)
  expect(larger.stderr.length).toBe(64 * 1024)
})

test("cancellation releases a reader even when a pipe has no EOF", async () => {
  let cancelled = false
  const controller = new AbortController()
  const stream = new ReadableStream<Uint8Array>({
    start(stream) {
      stream.enqueue(new TextEncoder().encode("ready"))
    },
    cancel() {
      cancelled = true
    },
  })
  const reading = readBoundedText(stream, 64, controller.signal)
  controller.abort()
  expect(await reading).toBe("ready")
  expect(cancelled).toBe(true)
  expect(stream.locked).toBe(false)
})

test("a previously cancelled probe never launches a process", async () => {
  await expect(runBoundedCommand(["synthetic-must-not-run"], AbortSignal.abort())).rejects.toThrow()
})
