import {
  type AgentSpeechEvents,
  speechObject as object,
  speechString as text,
  speechQuestions,
} from "../model/agent-speech"

/** Called only after the activity observer accepts the selected thread and live turn. */
export class CodexSpeechObserver {
  private response = ""

  reset() {
    this.response = ""
  }

  observe(message: Record<string, unknown>, events: AgentSpeechEvents) {
    const params = object(message.params)
    const method = text(message.method)
    const turn = object(params?.turn)
    const turnId = text(params?.turnId) || text(turn?.id)
    this.observeItem(method, object(params?.item), events)
    if (method.endsWith("requestApproval")) {
      events.onSpeech?.({
        id: `approval:${String(message.id)}`,
        kind: "approval",
        text: [text(params?.reason), text(params?.command)].filter(Boolean).join("\n"),
      })
    }
    if (
      [
        "item/tool/requestUserInput",
        "tool/requestUserInput",
        "mcpServer/elicitation/request",
      ].includes(method)
    ) {
      events.onSpeech?.({
        id: `question:${String(message.id)}`,
        kind: "question",
        text: speechQuestions(params?.questions) || text(params?.message),
      })
    }
    if (method !== "turn/completed") return
    if (turn?.status === "completed") {
      const items = Array.isArray(turn.items) ? turn.items.map(object) : []
      const final = items
        .filter(
          (candidate) =>
            candidate?.type === "agentMessage" &&
            candidate.delivery !== "async" &&
            candidate.phase !== "commentary",
        )
        .at(-1)
      const response = text(final?.text) || this.response
      if (response)
        events.onSpeech?.({ id: `completed:${turnId}`, kind: "completed", text: response })
    }
    this.reset()
  }

  private observeItem(
    method: string,
    item: Record<string, unknown> | null,
    events: AgentSpeechEvents,
  ) {
    if (
      (method === "item/started" || method === "item/completed") &&
      item?.type === "agentMessage"
    ) {
      if (item.delivery === "async") {
        const questions = speechQuestions(item.questions)
        if (questions)
          events.onSpeech?.({ id: `question:${text(item.id)}`, kind: "question", text: questions })
      } else if (method === "item/completed" && item.phase !== "commentary") {
        this.response = Array.from(text(item.text)).slice(0, 40_000).join("")
      }
    }
  }
}
