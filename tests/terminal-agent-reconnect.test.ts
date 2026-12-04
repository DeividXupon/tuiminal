import { expect, test } from "bun:test"
import {
  AGENT_RECONNECT_DELAY_MS as delay,
  AgentReconnectState,
  agentConnectionFailure,
} from "../packages/feature-terminal/src/model/agent-reconnect"

test("recovery requires a known conversation and three continuous minutes of disconnection", () => {
  const state = new AgentReconnectState()
  state.connection(false, 100)
  state.connection(false, 200)
  expect(state.takeRecovery(100 + delay)).toBe(false)
  state.sessionId = "original-thread"
  expect(state.takeRecovery(99 + delay)).toBe(false)
  expect(state.takeRecovery(100 + delay)).toBe(true)
  expect(state.takeRecovery(100 + delay * 2)).toBe(false)
})

test("healthy silence never restarts a session and separate outages do not accumulate", () => {
  const state = new AgentReconnectState("thread")
  expect(state.takeRecovery(delay * 100)).toBe(false)
  state.connection(false, 0)
  state.connection(true, delay - 1)
  expect(state.takeRecovery(delay)).toBe(false)
  state.connection(false, delay)
  expect(state.takeRecovery(delay * 2 - 1)).toBe(false)
  expect(state.takeRecovery(delay * 2)).toBe(true)
})

test("screen recovery and real progress cancel the timer without masking a lost transport", () => {
  const state = new AgentReconnectState("thread")
  state.screen("reconnecting", 0)
  state.screen(null, delay - 1)
  expect(state.takeRecovery(delay)).toBe(false)
  state.screen("reconnecting", delay)
  state.progress(delay + 1)
  state.screen("reconnecting", delay * 2)
  expect(state.takeRecovery(delay * 4)).toBe(false)
  state.screen(null, delay * 4)
  state.screen("reconnecting", delay * 4)
  expect(state.takeRecovery(delay * 5)).toBe(true)

  const lost = new AgentReconnectState("thread")
  lost.connection(false, 0)
  lost.progress(delay - 1)
  expect(lost.takeRecovery(delay)).toBe(true)
})

test("provider controls recognize the reported Codex failure and the other integrated harnesses", () => {
  for (const [provider, screen] of [
    [
      "codex",
      "■ Automatic reconnect could not restore this session. Your draft is still editable.",
    ],
    ["codex", "■ Automatic reconnect timed out while connecting to the server."],
    ["codex", "• Reconnect failed — check the endpoint, then relaunch (14m 09s)"],
    ["codex", "• Reconnecting... 3/5"],
    ["claude", "⏺ API Error: Connection error."],
    ["opencode", "Reconnecting…"],
  ] as const) {
    expect(agentConnectionFailure(provider, `${screen}\n${"\n".repeat(25)}`)).toBe(screen)
  }
  expect(
    agentConnectionFailure("codex", "› Explain why reconnect failed\nWorking (14m 09s)"),
  ).toBeNull()
  expect(
    agentConnectionFailure(
      "codex",
      "The log says: ■ Automatic reconnect could not restore this session.",
    ),
  ).toBeNull()
  expect(
    agentConnectionFailure(
      "codex",
      "› Here is the error:\n■ Automatic reconnect could not restore this session.\n• Reconnect failed — check the endpoint, then relaunch (14m 09s)",
    ),
  ).toBeNull()
  expect(agentConnectionFailure("claude", "API Error: 401 Invalid API key")).toBeNull()
  expect(
    agentConnectionFailure("opencode", "Running tests for the connection error handler"),
  ).toBeNull()
})
