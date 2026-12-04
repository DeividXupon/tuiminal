import "./setup"
import { expect, test } from "bun:test"
import type { AgentState } from "../packages/feature-terminal/src/model/agent-state"
import { ClaudeHookObserver } from "../packages/feature-terminal/src/services/claude-hooks"
import { OpenCodeObserver } from "../packages/feature-terminal/src/services/opencode-observer"

for (const protocol of ["v1", "v2"] as const) {
  for (const [asked, resolved] of [
    ["question.asked", "question.replied"],
    ["question.asked", "question.rejected"],
    ["permission.asked", "permission.replied"],
    ["form.created", "form.replied"],
    ["form.created", "form.cancelled"],
  ] as const) {
    test(`OpenCode ${protocol}: ${resolved} releases only the matching pending input`, () => {
      let state: AgentState = "unknown"
      const currentState = () => state
      const observer = new OpenCodeObserver(
        "http://127.0.0.1:1",
        "/fixture",
        undefined,
        {
          onState: (next) => {
            state = next
          },
          onActivity() {},
          onTitle() {},
          onUserMessageHistory() {},
          onError() {},
        },
        protocol,
      )
      const event = (type: string, data: Record<string, unknown> = {}, sessionID = "ses_one") =>
        observer.observeEvent({
          type,
          [protocol === "v1" ? "properties" : "data"]: { sessionID, ...data },
        })
      try {
        event("session.created", {
          info: { id: "ses_one", title: "Question", directory: "/fixture", time: { updated: 1 } },
        })
        event("session.status", { status: { type: "busy" } })
        const ask = (id: string) =>
          event(asked, asked === "form.created" ? { form: { id, sessionID: "ses_one" } } : { id })
        const reply = (id: string, sessionID?: string) =>
          event(resolved, asked === "form.created" ? { id } : { requestID: id }, sessionID)
        ask("question-one")
        expect(currentState()).toBe("blocked")
        // Work/status snapshots can continue while the prompt is visible.
        event("session.status", { status: { type: "busy" } })
        event("message.part.updated", { part: { type: "text", text: "Public progress" } })
        expect(currentState()).toBe("blocked")
        ask("question-two")
        reply("question-one", "ses_other")
        expect(currentState()).toBe("blocked")
        reply("question-one")
        expect(currentState()).toBe("blocked")
        reply("question-two")
        expect(currentState()).toBe("working")
        ask("question-three")
        expect(currentState()).toBe("blocked")
        event("session.error")
        expect(currentState()).toBe("unknown")
        event("session.status", { status: { type: "busy" } })
        expect(currentState()).toBe("working")
      } finally {
        observer.stop()
      }
    })
  }
}

for (const remote of [false, true]) {
  test(`Claude ${remote ? "remote" : "local"} hooks preserve questions until an answer, cancellation or new prompt`, () => {
    let state: AgentState = "unknown"
    const currentState = () => state
    // No session UUID: this pure observer fixture never writes resume metadata.
    const observer = new ClaudeHookObserver(
      { cwd: "/fixture", ...(remote ? { remoteProfileId: "fixture" } : {}) },
      {
        onState: (next) => {
          state = next
        },
        // The real launch adapter also publishes working when activity arrives.
        onActivity: () => {
          state = "working"
        },
        onTitle() {},
        onUserMessageHistory() {},
        onError() {},
      },
    )
    const event = (hook_event_name: string, data: Record<string, unknown> = {}) =>
      observer.receive({ hook_event_name, ...data })
    const question = {
      tool_name: "AskUserQuestion",
      tool_use_id: "ask-one",
      tool_input: { questions: [{ question: "Which option?" }] },
    }
    event("UserPromptSubmit", { prompt: "Help me" })
    event("PreToolUse", question)
    expect(currentState()).toBe("blocked")
    // PermissionRequest can omit the tool-use ID exposed by the tool hooks.
    event("PermissionRequest", { tool_name: "AskUserQuestion" })
    event("MessageDisplay", { delta: "Public progress" })
    event("PostToolUse", { tool_name: "Read", tool_use_id: "other-tool" })
    expect(currentState()).toBe("blocked")
    event("PostToolUse", question)
    expect(currentState()).toBe("working")
    event("PreToolUse", { ...question, tool_use_id: "ask-two" })
    event("PostToolUseFailure", { ...question, tool_use_id: "ask-two", is_interrupt: true })
    expect(currentState()).toBe("working")
    event("PreToolUse", { ...question, tool_use_id: "ask-three" })
    event("UserPromptSubmit", { prompt: "Continue with this instead" })
    expect(currentState()).toBe("working")
    event("Stop")
    expect(currentState()).toBe("done")
  })
}
