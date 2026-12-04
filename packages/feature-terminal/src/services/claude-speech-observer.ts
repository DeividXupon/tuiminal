import {
  type AgentSpeechEvents,
  speechObject as object,
  speechString as text,
  speechQuestions,
} from "../model/agent-speech"

export class ClaudeSpeechObserver {
  private pending = false
  private toolId = ""
  private sequence = 0

  observe(
    event: Record<string, unknown>,
    sessionId: string | null,
    turnId: string | undefined,
    events: AgentSpeechEvents,
  ) {
    const name = text(event.hook_event_name)
    const tool = text(event.tool_name)
    const input = object(event.tool_input)
    const content = text(input?.command) || text(input?.file_path) || text(input?.description)
    if (name === "PreToolUse") this.toolId = text(event.tool_use_id) || String(++this.sequence)
    if (name === "UserPromptSubmit" || name === "SessionStart") this.toolId = ""
    const id = `${sessionId}:${turnId}:${text(event.tool_use_id) || this.toolId || content}`
    if (["UserPromptSubmit", "SessionStart", "PostToolUse", "PostToolUseFailure"].includes(name))
      this.pending = false
    if (name === "PreToolUse") {
      this.pending = tool === "AskUserQuestion"
      if (this.pending)
        events.onSpeech?.({
          id: `question:${id}`,
          kind: "question",
          text: speechQuestions(input?.questions),
        })
    }
    if (name === "PermissionRequest" && tool !== "AskUserQuestion") {
      this.pending = true
      events.onSpeech?.({
        id: `approval:${id}`,
        kind: "approval",
        text: [tool, content].filter(Boolean).join(". "),
      })
    }
    const notification = text(event.notification_type)
    if (
      name === "Notification" &&
      !this.pending &&
      [
        "permission_prompt",
        "elicitation_dialog",
        "elicitation_url_dialog",
        "agent_needs_input",
      ].includes(notification)
    ) {
      this.pending = true
      events.onSpeech?.({
        id: `notification:${id}:${notification}:${text(event.message)}`,
        kind: notification === "permission_prompt" ? "approval" : "question",
        text: text(event.message),
      })
    }
    if (name === "Stop") {
      this.pending = false
      const response = text(event.last_assistant_message)
      if (response)
        events.onSpeech?.({
          id: `completed:${sessionId}:${turnId ?? response}`,
          kind: "completed",
          text: response,
        })
    }
  }
}
