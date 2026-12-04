import { object, type RecordValue } from "./codex-message-history"

const REPLY_START = "<send_user_message_question_reply>"
const REPLY_END = "</send_user_message_question_reply>"

function questionKey(value: unknown) {
  if (typeof value !== "string") return null
  try {
    const parts: unknown = JSON.parse(value)
    return Array.isArray(parts) &&
      parts.length === 3 &&
      parts[0] === "request_user_input_async" &&
      typeof parts[1] === "string" &&
      Number.isInteger(parts[2]) &&
      parts[2] >= 0
      ? JSON.stringify(parts)
      : null
  } catch {
    return null
  }
}

/** null means a new prompt supersedes the pending questions; [] means no resolution. */
function replyKeys(input: unknown): string[] | null {
  if (!Array.isArray(input)) return []
  const content = input
    .map(object)
    .filter((item) => item?.type !== "skill" && item?.type !== "mention")
  const meaningful = content.some((item) =>
    item?.type === "text"
      ? typeof item.text === "string" && Boolean(item.text.trim())
      : ["image", "localImage", "audio", "localAudio"].includes(String(item?.type)),
  )
  if (!meaningful) return []
  if (content.length !== 1 || content[0]?.type !== "text" || typeof content[0].text !== "string")
    return null
  let text = content[0].text.trim()
  if (text.startsWith("# Context from my IDE setup:\n")) {
    const marker = "\n## My request for Codex:\n"
    const offset = text.lastIndexOf(marker)
    if (offset < 0) return null
    text = text.slice(offset + marker.length).trim()
  }
  if (!text.startsWith(REPLY_START)) return null
  if (!text.endsWith(REPLY_END)) return []
  try {
    const parsed: unknown = JSON.parse(text.slice(REPLY_START.length, -REPLY_END.length))
    const replies = Array.isArray(parsed) ? parsed : [parsed]
    return replies.flatMap((value) => {
      const reply = object(value)
      if (typeof reply?.question !== "string" || typeof reply.answer !== "string") return []
      const key = questionKey(reply.questionItemId)
      return key ? [key] : []
    })
  } catch {
    return []
  }
}

/** Async questions are agentMessage items; their answers arrive as structured user input. */
export class CodexAsyncQuestions {
  private readonly unanswered = new Set<string>()
  private readonly answered = new Set<string>()

  get pending() {
    return this.unanswered.size > 0
  }

  clear() {
    this.unanswered.clear()
    this.answered.clear()
  }

  observeItem(item: RecordValue | null) {
    if (
      item?.type !== "agentMessage" ||
      item.delivery !== "async" ||
      typeof item.id !== "string" ||
      !Array.isArray(item.questions)
    )
      return
    for (const [index, value] of item.questions.entries()) {
      const question = object(value)
      if (typeof question?.title !== "string" || !question.title.trim()) continue
      const key = JSON.stringify(["request_user_input_async", item.id, index])
      if (!this.answered.has(key)) this.unanswered.add(key)
    }
  }

  replyKeys(input: unknown) {
    const keys = replyKeys(input)
    return keys === null ? [...this.unanswered] : keys.filter((key) => this.unanswered.has(key))
  }

  resolve(keys: readonly string[]) {
    for (const key of keys) {
      if (this.unanswered.delete(key)) this.answered.add(key)
    }
  }

  observeInput(input: unknown) {
    this.resolve(this.replyKeys(input))
  }
}
