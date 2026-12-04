import { expect, test } from "bun:test"
import { TerminalLaunches } from "../packages/feature-terminal/src/services/terminal-launches"
import {
  hasActiveTermAgentsProcesses,
  registerTerminalResource,
  registerTerminalSessionResource,
  stopAllTermAgentsProcesses,
} from "../packages/feature-terminal/src/services/terminal-resources"

test("background helpers alone do not require terminal exit confirmation", () => {
  const releaseHelper = registerTerminalResource({ stop: async () => {} })
  const releaseSession = registerTerminalSessionResource({ stop: async () => {} })
  try {
    expect(hasActiveTermAgentsProcesses()).toBe(true)
    releaseSession()
    expect(hasActiveTermAgentsProcesses()).toBe(false)
  } finally {
    releaseSession()
    releaseHelper()
  }
})

test("shutdown cancels pending launches before waiting for their cleanup", async () => {
  const launches = new TerminalLaunches()
  let cancelled = false
  const task = launches.run(
    "fixture",
    ({ signal }) =>
      new Promise<void>((resolve) => {
        signal.addEventListener(
          "abort",
          () => {
            cancelled = true
            resolve()
          },
          { once: true },
        )
      }),
  )
  try {
    expect(hasActiveTermAgentsProcesses()).toBe(true)
    await stopAllTermAgentsProcesses()
    await task
    expect(cancelled).toBe(true)
    expect(hasActiveTermAgentsProcesses()).toBe(false)
  } finally {
    launches.dispose()
    await task
  }
})
