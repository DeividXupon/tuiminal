import { expect, test } from "bun:test"
import type { AgentActivity, AgentState } from "../packages/feature-terminal/src/model/agent-state"
import {
  type CodexAppServerEvents,
  createCodexRelay,
  inspectClientFrame,
  inspectUpstreamFrame,
} from "../packages/feature-terminal/src/services/codex-relay-observer"
import { codexResumeThreads } from "../packages/feature-terminal/src/services/codex-resume-protocol"

function fixture(remote: boolean) {
  const relay = createCodexRelay(remote ? { id: "fixture", name: "Fixture" } : undefined)
  let state: AgentState = "idle"
  let activity: AgentActivity | null = null
  let pendingInput = false
  const events: CodexAppServerEvents = {
    onPendingInput(value) {
      pendingInput = value
    },
    onState(value) {
      state = value
      activity = value === "working" ? "thinking" : null
    },
    onActivity(value) {
      state = "working"
      activity = value
    },
    onHydrated(thread) {
      state = thread.state
    },
    onTitle() {},
    onUserMessage() {},
    onUserMessageHistory() {},
    onError() {},
  }
  const server = (message: unknown) =>
    inspectUpstreamFrame(JSON.stringify(message), relay, events, 1)
  const client = (message: unknown) => inspectClientFrame(JSON.stringify(message), relay, events, 1)
  const event = (method: string, params: Record<string, unknown> = {}, id?: string | number) =>
    server({
      method,
      params: { threadId: "selected", ...params },
      ...(id === undefined ? {} : { id }),
    })
  const select = (status: unknown = { type: "idle" }, turns: unknown[] = []) => {
    client({ id: 1, method: "thread/resume", params: { threadId: "selected" } })
    server({ id: 1, result: { thread: { id: "selected", status, turns } } })
  }
  select()
  return {
    server,
    client,
    event,
    select,
    status: () => ({ state, activity }),
    pendingInput: () => pendingInput,
  }
}

for (const remote of [false, true]) {
  const origin = remote ? "remote" : "local"

  test(`${origin} Codex tracks successive prompts when turn start is confirmed by its response`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    for (const number of [2, 3]) {
      const turnId = `turn-${number}`
      f.client({
        id: number,
        method: "turn/start",
        params: { threadId: "selected", input: [{ type: "text", text: `Task ${number}` }] },
      })
      expect(f.status().state).toBe("done")
      f.server({ id: number, result: { turn: { id: turnId, status: "inProgress", items: [] } } })
      expect(f.status()).toEqual({ state: "working", activity: "thinking" })
      f.event("turn/completed", { turn: { id: `turn-${number - 1}`, status: "completed" } })
      f.event("item/started", { turnId, item: { type: "commandExecution" } })
      expect(f.status()).toEqual({ state: "working", activity: "running" })
      f.event("item/commandExecution/requestApproval", { turnId }, `approval-${number}`)
      expect(f.status().state).toBe("blocked")
      f.event("turn/started", { turn: { id: turnId, status: "inProgress" } })
      expect(f.status().state).toBe("blocked")
      f.client({ id: `approval-${number}`, result: { decision: "accept" } })
      expect(f.status().state).toBe("working")
      f.event("turn/completed", { turn: { id: turnId, status: "completed" } })
      expect(f.status().state).toBe("done")
    }
  })

  test(`${origin} Codex ignores rejected starts and responses for unrelated threads`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.client({ id: 2, method: "turn/start", params: { threadId: "selected" } })
    f.server({ id: 2, error: { code: -32600, message: "Rejected" } })
    f.client({ id: 3, method: "turn/start", params: { threadId: "child" } })
    f.server({ id: 3, result: { turn: { id: "child-turn", status: "inProgress" } } })
    f.server({ id: 4, result: { turn: { id: "unrelated", status: "inProgress" } } })
    expect(f.status().state).toBe("done")
  })

  test(`${origin} Codex does not reset live or completed turns when the start response arrives late`, () => {
    const f = fixture(remote)
    f.client({ id: 2, method: "turn/start", params: { threadId: "selected" } })
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("item/commandExecution/requestApproval", { turnId: "turn-1" }, 10)
    f.server({ id: 2, result: { turn: { id: "turn-1", status: "inProgress" } } })
    expect(f.status().state).toBe("blocked")
    f.client({ id: 10, result: { decision: "accept" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.client({ id: 3, method: "turn/start", params: { threadId: "selected" } })
    f.event("turn/started", { turn: { id: "turn-2", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "turn-2", status: "completed" } })
    f.server({ id: 3, result: { turn: { id: "turn-2", status: "inProgress" } } })
    expect(f.status().state).toBe("done")
  })

  test(`${origin} Codex rejects stale start responses after a newer turn or thread selection`, () => {
    const f = fixture(remote)
    f.client({ id: 2, method: "turn/start", params: { threadId: "selected" } })
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.event("turn/started", { turn: { id: "turn-2", status: "inProgress" } })
    f.event("item/started", { turnId: "turn-2", item: { type: "commandExecution" } })
    f.server({ id: 2, result: { turn: { id: "turn-1", status: "inProgress" } } })
    expect(f.status()).toEqual({ state: "working", activity: "running" })

    const resumed = fixture(remote)
    resumed.select({ type: "idle" }, [{ id: "previous", status: "completed" }])
    resumed.client({ id: 2, method: "turn/start", params: { threadId: "selected" } })
    resumed.select()
    resumed.server({ id: 2, result: { turn: { id: "stale", status: "inProgress" } } })
    expect(resumed.status().state).toBe("idle")
    resumed.select({ type: "idle" }, [{ id: "previous", status: "completed" }])
    resumed.client({ id: 3, method: "turn/start", params: { threadId: "selected" } })
    resumed.server({ id: 3, result: { turn: { id: "next", status: "inProgress" } } })
    expect(resumed.status().state).toBe("working")
  })

  test(`${origin} Codex waits for user input until every pending request resolves`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("item/tool/requestUserInput", { turnId: "turn-1", isBlocking: true }, 7)
    expect(f.status().state).toBe("blocked")
    f.event("item/agentMessage/delta", { turnId: "turn-1", delta: "Choose an option" })
    f.event("thread/status/changed", { status: { type: "active", activeFlags: [] } })
    expect(f.status().state).toBe("blocked")
    f.event("mcpServer/elicitation/request", { turnId: "turn-1" }, "7")
    f.client({ id: 7, result: { answers: {} } })
    expect(f.status().state).toBe("blocked")
    f.event("serverRequest/resolved", { requestId: "7" })
    expect(f.status().state).toBe("working")
    f.event("item/started", { turnId: "turn-1", item: { type: "commandExecution" } })
    expect(f.status()).toEqual({ state: "working", activity: "running" })
    f.event("thread/status/changed", { status: { type: "active", activeFlags: [] } })
    expect(f.status().activity).toBe("running")
  })

  test(`${origin} Codex keeps completed turns settled despite late activity and unrelated threads`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.event("thread/status/changed", { status: { type: "idle" } })
    f.event("thread/status/changed", { status: { type: "notLoaded" } })
    f.event("turn/plan/updated", { turnId: "turn-1", plan: [] })
    f.event("item/agentMessage/delta", { turnId: "turn-1", delta: "Final response" })
    f.event("item/started", {
      threadId: "child",
      turnId: "child-turn",
      item: { type: "reasoning" },
    })
    f.event("turn/started", { threadId: "child", turn: { id: "child-turn", status: "inProgress" } })
    expect(f.status().state).toBe("done")
    f.event("turn/started", { turn: { id: "turn-2", status: "inProgress" } })
    f.event("item/started", { turnId: "turn-2", item: { type: "fileChange" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    expect(f.status()).toEqual({ state: "working", activity: "coding" })
  })

  test(`${origin} Codex reopens completed activity from authoritative thread status`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.event("thread/status/changed", {
      threadId: "child",
      status: { type: "active", activeFlags: [] },
    })
    expect(f.status().state).toBe("done")
    f.event("thread/status/changed", { status: { type: "active", activeFlags: [] } })
    expect(f.status()).toEqual({ state: "working", activity: "thinking" })
    f.event("item/started", { turnId: "turn-1", item: { type: "commandExecution" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    expect(f.status()).toEqual({ state: "working", activity: "thinking" })
    f.event("item/started", { turnId: "turn-2", item: { type: "reasoning" } })
    f.event("item/agentMessage/delta", { turnId: "turn-2", delta: "Working" })
    expect(f.status()).toEqual({ state: "working", activity: "writing" })
    f.event("turn/completed", { turn: { id: "turn-2", status: "completed" } })
    expect(f.status().state).toBe("done")
    f.event("thread/status/changed", {
      status: { type: "active", activeFlags: ["waitingOnUserInput"] },
    })
    expect(f.status().state).toBe("blocked")
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("item/agentMessage/delta", { turnId: "turn-1", delta: "Late" })
    expect(f.status().state).toBe("blocked")
    f.event("thread/status/changed", { status: { type: "active", activeFlags: [] } })
    f.event("item/started", { turnId: "turn-3", item: { type: "commandExecution" } })
    expect(f.status()).toEqual({ state: "working", activity: "running" })
  })

  test(`${origin} Codex recognizes activity from a new turn before its start event`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "first", status: "inProgress" } })
    f.event("turn/started", { turn: { id: "second", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "second", status: "completed" } })
    for (const turnId of ["first", "second"]) {
      f.event("item/started", { turnId, item: { type: "commandExecution" } })
      expect(f.status().state).toBe("done")
    }
    f.event("item/started", { turnId: "next", item: { type: "commandExecution" } })
    expect(f.status()).toEqual({ state: "working", activity: "running" })
    f.event("item/commandExecution/requestApproval", { turnId: "next" }, "approval")
    f.event("turn/started", { turn: { id: "next", status: "inProgress" } })
    expect(f.status().state).toBe("blocked")
    f.client({ id: "approval", result: { decision: "accept" } })
    expect(f.status().state).toBe("working")
    f.event("turn/completed", { turn: { id: "next", status: "completed" } })
    expect(f.status().state).toBe("done")
  })

  test(`${origin} Codex accepts a start response after thread status reactivates it`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.client({ id: 2, method: "turn/start", params: { threadId: "selected" } })
    f.event("thread/status/changed", { status: { type: "active", activeFlags: [] } })
    expect(f.status().state).toBe("working")
    f.server({ id: 2, result: { turn: { id: "turn-2", status: "inProgress" } } })
    f.event("item/started", { turnId: "turn-2", item: { type: "commandExecution" } })
    expect(f.status()).toEqual({ state: "working", activity: "running" })
    f.event("turn/completed", { turn: { id: "turn-2", status: "completed" } })
    expect(f.status().state).toBe("done")
  })

  test(`${origin} Codex observes explicit idle without claiming successful completion`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("thread/status/changed", { status: { type: "idle" } })
    expect(f.status().state).toBe("idle")
    f.event("turn/completed", { turn: { id: "turn-1", status: "failed" } })
    f.event("thread/status/changed", { status: { type: "idle" } })
    f.event("item/started", { turnId: "turn-1", item: { type: "reasoning" } })
    expect(f.status().state).toBe("unknown")
  })

  test(`${origin} Codex recognizes waiting flags during resume and live updates`, () => {
    const f = fixture(remote)
    const status = { type: "active", activeFlags: ["waitingOnUserInput"] }
    f.select(status, [{ id: "turn-1", status: "inProgress" }])
    expect(f.status().state).toBe("blocked")
    f.event("item/started", { turnId: "turn-1", item: { type: "reasoning" } })
    expect(f.status().state).toBe("blocked")
    f.event("thread/status/changed", { status: { type: "active", activeFlags: [] } })
    expect(f.status().state).toBe("working")
    f.event("thread/status/changed", { status })
    expect(f.status().state).toBe("blocked")
    expect(codexResumeThreads({ result: { data: [{ id: "selected", status }] } })[0]?.state).toBe(
      "blocked",
    )
  })

  test(`${origin} Codex keeps optional questions nonblocking and clears blockers on completion`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("item/tool/requestUserInput", { turnId: "turn-1", isBlocking: false }, 1)
    expect(f.status().state).toBe("working")
    f.event("item/commandExecution/requestApproval", { turnId: "turn-1" }, 2)
    expect(f.status().state).toBe("blocked")
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.client({ id: 2, result: { decision: "accept" } })
    f.event("serverRequest/resolved", { requestId: 2 })
    expect(f.status().state).toBe("done")
  })

  test(`${origin} Codex keeps optional questions visible through activity and clears them on completion`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("item/tool/requestUserInput", { turnId: "turn-1", isBlocking: false }, 7)
    expect(f.pendingInput()).toBe(true)
    f.event("item/started", { turnId: "turn-1", item: { type: "commandExecution" } })
    expect(f.status()).toEqual({ state: "working", activity: "running" })
    expect(f.pendingInput()).toBe(true)
    f.event("tool/requestUserInput", { turnId: "turn-1", isBlocking: false }, "7")
    f.client({ id: 7, result: { answers: {} } })
    expect(f.pendingInput()).toBe(true)
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    expect(f.status().state).toBe("done")
    expect(f.pendingInput()).toBe(false)
    f.event("serverRequest/resolved", { requestId: "7", turnId: "turn-1" })
    expect(f.pendingInput()).toBe(false)
    expect(f.status().state).toBe("done")
    f.event("turn/started", { turn: { id: "turn-2", status: "inProgress" } })
    f.event("item/tool/requestUserInput", { turnId: "turn-2", isBlocking: false }, 8)
    expect(f.pendingInput()).toBe(true)
    f.client({ id: 8, error: { code: -1, message: "Cancelled" } })
    expect(f.pendingInput()).toBe(false)
    expect(f.status().state).toBe("working")
  })

  test(`${origin} Codex scopes asynchronous questions to the selected conversation`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    f.event("item/tool/requestUserInput", { threadId: "child", isBlocking: false }, 7)
    expect(f.pendingInput()).toBe(false)
    f.event("item/tool/requestUserInput", { turnId: "turn-1", isBlocking: false }, 8)
    f.event("serverRequest/resolved", { threadId: "child", requestId: 8 })
    expect(f.pendingInput()).toBe(true)
    f.select()
    expect(f.pendingInput()).toBe(false)
  })

  test(`${origin} Codex observes real async agentMessage questions and correlates partial answers`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    const item = {
      type: "agentMessage",
      id: "call-question",
      delivery: "async",
      phase: "final_answer",
      text: "Choose",
      questions: [{ title: "First?" }, { title: "Second?" }],
    }
    const input = (index: number) => [
      {
        type: "text",
        text: `<send_user_message_question_reply>${JSON.stringify([{ questionItemId: JSON.stringify(["request_user_input_async", item.id, index]), question: "Choice?", answer: "Yes" }])}</send_user_message_question_reply>`,
      },
    ]
    f.event("item/started", { threadId: "child", item })
    expect(f.pendingInput()).toBe(false)
    f.event("item/started", { turnId: "turn-1", item })
    expect(f.pendingInput()).toBe(true)
    expect(f.status()).toEqual({ state: "working", activity: "writing" })
    f.client({ id: 19, method: "turn/steer", params: { threadId: "selected", input: input(0) } })
    f.server({ id: 19, error: { message: "Synthetic failure", code: -1 } })
    expect(f.pendingInput()).toBe(true)
    f.client({ id: 20, method: "turn/steer", params: { threadId: "selected", input: input(0) } })
    f.server({ id: 20, result: {} })
    expect(f.pendingInput()).toBe(true)
    f.event("item/completed", { turnId: "turn-1", item })
    f.event("item/agentMessage/delta", { turnId: "turn-1", delta: "Still working" })
    expect(f.pendingInput()).toBe(true)
    f.client({ id: 21, method: "turn/steer", params: { threadId: "child", input: input(1) } })
    expect(f.pendingInput()).toBe(true)
    f.event("item/started", { turnId: "turn-1", item: { type: "userMessage", content: input(1) } })
    expect(f.pendingInput()).toBe(false)
    f.event("item/completed", { turnId: "turn-1", item })
    expect(f.pendingInput()).toBe(false)
    expect(f.status()).toEqual({ state: "working", activity: "writing" })
  })

  test(`${origin} Codex clears unanswered async questions when work ends`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    const item = {
      type: "agentMessage",
      id: "call-2",
      delivery: "async",
      text: "Question",
      questions: [{ title: "Continue?", options: ["Yes", "No"] }],
    }
    f.event("item/completed", { turnId: "turn-1", item })
    expect(f.pendingInput()).toBe(true)
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    expect(f.status().state).toBe("done")
    expect(f.pendingInput()).toBe(false)
    f.event("item/completed", { turnId: "turn-1", item })
    expect(f.pendingInput()).toBe(false)
    f.event("turn/started", { turn: { id: "turn-2", status: "inProgress" } })
    f.event("item/completed", { turnId: "turn-2", item: { ...item, id: "call-3" } })
    f.event("turn/completed", { turn: { id: "turn-1", status: "completed" } })
    f.event("turn/completed", { threadId: "child", turn: { id: "turn-2", status: "completed" } })
    expect(f.pendingInput()).toBe(true)
    f.event("turn/completed", { turn: { id: "turn-2", status: "interrupted" } })
    expect(f.status().state).toBe("unknown")
    expect(f.pendingInput()).toBe(false)
  })

  test(`${origin} Codex clears superseded questions only after the new prompt is accepted`, () => {
    const f = fixture(remote)
    f.event("turn/started", { turn: { id: "turn-1", status: "inProgress" } })
    const item = {
      type: "agentMessage",
      id: "old",
      delivery: "async",
      text: "Choice?",
      questions: [{ title: "Choice?" }],
    }
    f.event("item/completed", { turnId: "turn-1", item })
    const prompt = { threadId: "selected", input: [{ type: "text", text: "Do the next task" }] }
    f.client({ id: 30, method: "turn/steer", params: prompt })
    expect(f.pendingInput()).toBe(true)
    f.server({ id: 30, error: { code: -1, message: "Rejected" } })
    expect(f.pendingInput()).toBe(true)
    f.client({ id: 31, method: "turn/steer", params: prompt })
    f.event("item/completed", { turnId: "turn-1", item: { ...item, id: "new" } })
    f.server({ id: 31, result: {} })
    expect(f.pendingInput()).toBe(true)
    f.client({ id: 32, method: "turn/steer", params: prompt })
    f.server({ id: 32, result: {} })
    expect(f.pendingInput()).toBe(false)
    f.event("item/completed", { turnId: "turn-1", item })
    expect(f.pendingInput()).toBe(false)
  })
}
