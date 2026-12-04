export type AgentSpeechEvent = {
  id: string
  kind: "completed" | "question" | "approval"
  text: string
}

export type AgentSpeechEvents = { onSpeech?: (event: AgentSpeechEvent) => void }

export function speechObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function speechString(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

export function speechQuestions(value: unknown) {
  if (!Array.isArray(value)) return ""
  return value
    .map((value) => {
      const question = speechObject(value)
      if (!question) return ""
      const title = speechString(question.question) || speechString(question.title)
      if (!title) return ""
      const options = Array.isArray(question.options)
        ? question.options
            .map((option) => {
              const record = speechObject(option)
              return typeof option === "string" ? option : speechString(record?.label)
            })
            .filter(Boolean)
        : []
      if (!options.length) return title
      const separator = /[.!?。！？]$/u.test(title) ? " " : ". "
      return title + separator + options.join(". ")
    })
    .filter(Boolean)
    .join("\n")
}

/** Keep each owned speech process short without dropping the rest of a long answer. */
export function splitAgentSpeech(text: string) {
  const normalized = text
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
  const chunks: string[] = []
  const characters = Array.from(normalized)
  const limit = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
    normalized,
  )
    ? 100
    : 300
  let start = 0
  while (start < characters.length) {
    let end = Math.min(start + limit, characters.length)
    if (end < characters.length) {
      const head = characters.slice(start, end).join("")
      const boundary = Math.max(
        head.lastIndexOf(". "),
        head.lastIndexOf("。"),
        head.lastIndexOf(" "),
      )
      if (boundary > limit / 3) end = start + Array.from(head.slice(0, boundary + 1)).length
    }
    const chunk = characters.slice(start, end).join("").trim()
    if (chunk) chunks.push(chunk)
    start = end
    while (characters[start] === " ") start += 1
  }
  return chunks
}
