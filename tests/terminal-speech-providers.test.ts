import { expect, test } from "bun:test"
import type { AgentSpeechEvent } from "../packages/feature-terminal/src/model/agent-speech"
import {
  EMPTY_AGENT_MESSAGE_TURN_DETAIL,
  type AgentMessageHistoryEntry,
} from "../packages/feature-terminal/src/model/agent-message-history"
import {
  createCodexRelay,
  inspectClientFrame,
  inspectUpstreamFrame,
  type CodexAppServerEvents,
} from "../packages/feature-terminal/src/services/codex-relay-observer"
import { ClaudeHookObserver } from "../packages/feature-terminal/src/services/claude-hooks"
import { OpenCodeObserver } from "../packages/feature-terminal/src/services/opencode-observer"
import { OpenCodeSpeechObserver } from "../packages/feature-terminal/src/services/opencode-speech-observer"

function events(spoken: AgentSpeechEvent[]) {
  return {
    onSpeech: (event: AgentSpeechEvent) => spoken.push(event),
    onState() {},
    onActivity() {},
    onTitle() {},
    onUserMessage() {},
    onUserMessageHistory() {},
    onError() {},
  }
}

test.each([false, true])(
  "Codex speech uses live selected-thread events (remote: %s), never history or reasoning",
  (remote) => {
    const spoken: AgentSpeechEvent[] = []
    const relay = createCodexRelay(remote ? { id: "remote", name: "Remote" } : undefined)
    const callbacks: CodexAppServerEvents = events(spoken)
    const server = (message: unknown) =>
      inspectUpstreamFrame(JSON.stringify(message), relay, callbacks, 1)
    inspectClientFrame(
      JSON.stringify({ id: "resume", method: "thread/resume", params: { threadId: "selected" } }),
      relay,
      callbacks,
      1,
    )
    server({
      id: "resume",
      result: {
        thread: {
          id: "selected",
          status: { type: "idle" },
          turns: [
            {
              id: "past",
              status: "completed",
              items: [{ type: "agentMessage", text: "Historical" }],
            },
          ],
        },
      },
    })
    const event = (method: string, params: Record<string, unknown>, id?: number) =>
      server({ method, id, params: { threadId: "selected", turnId: "turn", ...params } })
    expect(spoken).toEqual([])
    event("turn/started", { turn: { id: "turn", status: "inProgress" } })
    event("item/completed", { item: { type: "reasoning", text: "Never read this" } })
    event("item/completed", {
      item: { type: "agentMessage", phase: "commentary", text: "Progress" },
    })
    event("item/completed", { threadId: "other", item: { type: "agentMessage", text: "Foreign" } })
    expect(spoken).toEqual([])
    event(
      "item/tool/requestUserInput",
      { questions: [{ question: "Which option?", options: [{ label: "One" }, { label: "Two" }] }] },
      1,
    )
    event(
      "item/commandExecution/requestApproval",
      { reason: "Run the tests?", command: "bun test" },
      2,
    )
    event("item/completed", {
      item: {
        id: "async",
        type: "agentMessage",
        delivery: "async",
        questions: [{ title: "Continue?", options: ["Yes", "No"] }],
      },
    })
    event("item/completed", {
      item: { type: "agentMessage", phase: "final_answer", text: "All done." },
    })
    event("turn/completed", { turn: { id: "turn", status: "completed" } })
    event("turn/completed", { turn: { id: "turn", status: "completed" } })
    expect(spoken.map(({ kind, text }) => ({ kind, text }))).toEqual([
      { kind: "question", text: "Which option? One. Two" },
      { kind: "approval", text: "Run the tests?\nbun test" },
      { kind: "question", text: "Continue? Yes. No" },
      { kind: "completed", text: "All done." },
    ])
    event("turn/started", { turnId: "failed", turn: { id: "failed", status: "inProgress" } })
    event("item/completed", {
      turnId: "failed",
      item: { type: "agentMessage", text: "Incomplete" },
    })
    event("turn/completed", { turnId: "failed", turn: { id: "failed", status: "failed" } })
    expect(spoken).toHaveLength(4)
  },
)

test("Claude hooks speak actual questions, approval details and successful final responses", () => {
  const spoken: AgentSpeechEvent[] = []
  const observer = new ClaudeHookObserver(
    { cwd: process.env.TUIMINAL_WORKDIR ?? "/tmp" },
    events(spoken),
  )
  const send = (hook_event_name: string, extra = {}) =>
    observer.receive({
      hook_event_name,
      session_id: "11111111-1111-4111-8111-111111111111",
      ...extra,
    })
  send("SessionStart")
  send("UserPromptSubmit", { prompt_id: "one", prompt: "Help" })
  send("PreToolUse", {
    tool_use_id: "q1",
    tool_name: "AskUserQuestion",
    tool_input: { questions: [{ question: "Use blue?", options: [{ label: "Yes" }] }] },
  })
  send("Notification", { notification_type: "agent_needs_input", message: "Duplicate alert" })
  send("PostToolUse", { tool_use_id: "q1", tool_name: "AskUserQuestion" })
  send("PermissionRequest", {
    tool_use_id: "p1",
    tool_name: "Bash",
    tool_input: { command: "bun test" },
  })
  send("Notification", { notification_type: "permission_prompt", message: "Duplicate permission" })
  send("Stop", { last_assistant_message: "Tests passed." })
  send("StopFailure", { last_assistant_message: "Should not be spoken" })
  expect(spoken.map(({ kind, text }) => ({ kind, text }))).toEqual([
    { kind: "question", text: "Use blue? Yes" },
    { kind: "approval", text: "Bash. bun test" },
    { kind: "completed", text: "Tests passed." },
  ])
})

test.each(["v1", "v2"] as const)(
  "OpenCode %s forwards question and approval text from owned root sessions",
  (protocol) => {
    const spoken: AgentSpeechEvent[] = []
    const directory = process.env.TUIMINAL_WORKDIR ?? "/tmp"
    const observer = new OpenCodeObserver(
      "http://127.0.0.1:1",
      directory,
      undefined,
      events(spoken),
      protocol,
    )
    try {
      observer.observeEvent({
        type: "session.created",
        properties: { info: { id: "ses_one", directory, title: "One" } },
      })
      observer.observeEvent({
        type: "question.asked",
        properties: { sessionID: "ses_one", id: "q1", questions: [{ question: "Continue?" }] },
      })
      observer.observeEvent({
        type: "permission.asked",
        properties: { sessionID: "ses_one", id: "p1", permission: "bash", patterns: ["bun test"] },
      })
      observer.observeEvent({
        type: "form.created",
        data: {
          form: {
            id: "frm_one",
            sessionID: "ses_one",
            title: "Questions",
            metadata: { kind: "question" },
            fields: [
              { description: "Which engine?", options: [{ label: "eSpeak NG" }] },
              { hidden: true, description: "Invisible" },
            ],
          },
        },
      })
      observer.observeEvent({
        type: "question.asked",
        properties: { sessionID: "foreign", id: "q2", questions: [{ question: "Foreign" }] },
      })
      expect(spoken.map((event) => event.text)).toEqual([
        "Continue?",
        "bash. bun test",
        "Which engine? eSpeak NG",
      ])
    } finally {
      observer.stop()
    }
  },
)

function history(id: string, finalResponse: string): AgentMessageHistoryEntry {
  return {
    ...EMPTY_AGENT_MESSAGE_TURN_DETAIL,
    id,
    turnId: id,
    text: "Prompt",
    sentAt: 1,
    durationMs: 1,
    status: "completed",
    hasImage: false,
    hasAudio: false,
    hasSkill: false,
    model: null,
    effort: null,
    serviceTier: null,
    finalResponse,
  }
}

test("OpenCode waits for a live successful completion and late final text, without replaying hydration", () => {
  const spoken: AgentSpeechEvent[] = []
  const observer = new OpenCodeSpeechObserver("ses_one")
  const callbacks = events(spoken)
  observer.hydrate([history("old", "Old answer")], callbacks)
  observer.observe({ type: "session.execution.started" }, callbacks)
  observer.observe({ type: "session.execution.succeeded" }, callbacks)
  observer.hydrate([history("old", "Old answer")], callbacks)
  expect(spoken).toEqual([])
  observer.hydrate([history("new", "New answer")], callbacks)
  observer.hydrate([history("new", "New answer")], callbacks)
  observer.observe({ type: "session.execution.started" }, callbacks)
  observer.observe({ type: "session.execution.failed" }, callbacks)
  observer.hydrate([{ ...history("failed", "Do not speak"), status: "failed" }], callbacks)
  expect(spoken).toEqual([{ id: "ses_one:completed:new", kind: "completed", text: "New answer" }])
})

test("OpenCode keeps early final text until success and treats an initial late snapshot as history", () => {
  const spoken: AgentSpeechEvent[] = []
  const observer = new OpenCodeSpeechObserver("resumed")
  const callbacks = events(spoken)
  observer.observe({ type: "session.execution.started" }, callbacks)
  observer.hydrate([history("old", "Historical")], callbacks)
  observer.hydrate([history("new", "Final arrives first")], callbacks)
  observer.observe({ type: "session.tool.success" }, callbacks)
  expect(spoken).toEqual([])
  observer.observe({ type: "session.execution.succeeded" }, callbacks)
  expect(spoken.map((event) => event.text)).toEqual(["Final arrives first"])
})

test("OpenCode public hydration delivers the final answer after a live completion", async () => {
  const spoken: AgentSpeechEvent[] = []
  const directory = process.env.TUIMINAL_WORKDIR ?? "/tmp"
  let complete = false
  const session = { id: "ses_live", title: "Live", directory }
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname
      if (path.endsWith("/message"))
        return Response.json({
          data: [
            {
              info: { id: "user", role: "user", time: { created: 1700000000000 } },
              parts: [{ type: "text", text: "Prompt" }],
            },
            ...(complete
              ? [
                  {
                    info: {
                      id: "assistant",
                      parentID: "user",
                      role: "assistant",
                      time: { completed: 1700000001000 },
                    },
                    parts: [
                      { type: "reasoning", text: "Never speak reasoning" },
                      { type: "text", text: "Final public answer." },
                    ],
                  },
                ]
              : []),
          ],
        })
      if (path.endsWith("/active"))
        return Response.json({ data: { ses_live: { type: complete ? "idle" : "running" } } })
      return Response.json({ data: session })
    },
  })
  let hydrated!: () => void
  const ready = new Promise<void>((resolve) => {
    hydrated = resolve
  })
  let delivered!: () => void
  const done = new Promise<void>((resolve) => {
    delivered = resolve
  })
  const observer = new OpenCodeObserver(
    server.url.toString(),
    directory,
    undefined,
    {
      ...events(spoken),
      onHydrated: () => hydrated(),
      onSpeech: (event) => {
        spoken.push(event)
        delivered()
      },
    },
    "v2",
  )
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), 2000)
  const deadline = new Promise<never>((_, reject) =>
    timeout.signal.addEventListener("abort", () => reject(new Error("Missing speech hydration")), {
      once: true,
    }),
  )
  try {
    observer.observeEvent({ type: "session.created", data: { info: session } })
    observer.observeEvent({ type: "session.execution.started", data: { sessionID: session.id } })
    await Promise.race([ready, deadline])
    expect(spoken).toEqual([])
    complete = true
    observer.observeEvent({ type: "session.execution.succeeded", data: { sessionID: session.id } })
    await Promise.race([done, deadline])
    expect(spoken).toEqual([
      { id: "ses_live:completed:opencode:user", kind: "completed", text: "Final public answer." },
    ])
  } finally {
    clearTimeout(timer)
    observer.stop()
    server.stop(true)
  }
})
