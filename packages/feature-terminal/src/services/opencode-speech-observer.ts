import type { AgentMessageHistoryEntry } from "../model/agent-message-history"
import {
  type AgentSpeechEvents,
  speechObject as object,
  speechString as text,
  speechQuestions,
} from "../model/agent-speech"
import { openCodeEventState, unwrapOpenCodeEvent } from "./opencode-events"

export class OpenCodeSpeechObserver {
  private live = false
  private completed = false
  private hydrated = false
  private candidate: AgentMessageHistoryEntry | null = null
  private readonly known = new Set<string>()

  constructor(private readonly sessionId: string) {}

  observe(value: unknown, events: AgentSpeechEvents) {
    const event = unwrapOpenCodeEvent(value)
    const type = text(event?.type)
    const state = openCodeEventState(value)
    // A newly created root has no historical messages to replay.
    if (type === "session.created") this.hydrated = true
    if (state === "working") {
      if (!this.live) this.candidate = null
      this.live = true
      this.completed = false
    }
    if (state === "unknown") {
      this.live = false
      this.completed = false
      this.candidate = null
    }
    if (this.live && (state === "done" || state === "idle")) this.completed = true
    this.publish(events)
    if (!["question.asked", "permission.asked", "form.created"].includes(type)) return
    const properties = object(event?.properties) ?? object(event?.data)
    const form = object(properties?.form) ?? properties
    const metadata = object(form?.metadata)
    const permission = type === "permission.asked" || metadata?.kind === "permission"
    const fields = Array.isArray(form?.fields)
      ? form.fields
          .map(object)
          .filter((field) => field && !field.hidden)
          .map((field) => ({
            question: text(field?.description) || text(field?.title),
            options: field?.options,
          }))
      : []
    const message = permission
      ? [
          text(form?.permission) || text(form?.title),
          ...(Array.isArray(form?.patterns) ? form.patterns.map(text) : []),
          speechQuestions(fields),
        ]
          .filter(Boolean)
          .join(". ")
      : speechQuestions(form?.questions) ||
        speechQuestions(fields) ||
        text(form?.title) ||
        text(form?.message)
    events.onSpeech?.({
      id: `${this.sessionId}:${type}:${text(form?.id) || message}`,
      kind: permission ? "approval" : "question",
      text: message,
    })
  }

  hydrate(messages: readonly AgentMessageHistoryEntry[], events: AgentSpeechEvents) {
    const latest = messages.at(-1)
    if (
      this.live &&
      this.hydrated &&
      latest?.status === "completed" &&
      latest.finalResponse &&
      !this.known.has(latest.id)
    ) {
      this.candidate = latest
    }
    for (const message of messages) {
      if (message.status === "completed" && message.finalResponse) this.known.add(message.id)
    }
    this.hydrated = true
    this.publish(events)
    while (this.known.size > 256) {
      const oldest = this.known.values().next().value
      if (oldest === undefined) break
      this.known.delete(oldest)
    }
  }

  private publish(events: AgentSpeechEvents) {
    if (!this.completed || !this.candidate) return
    events.onSpeech?.({
      id: `${this.sessionId}:completed:${this.candidate.id}`,
      kind: "completed",
      text: this.candidate.finalResponse,
    })
    this.candidate = null
    this.live = false
    this.completed = false
  }
}
