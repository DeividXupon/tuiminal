type Hook = Record<string, unknown>

/** Keep a live prompt through unrelated tool completions and streamed text. */
export class ClaudePendingInput {
  private readonly tools = new Set<string>()
  private notification = false

  get pending() {
    return this.notification || this.tools.size > 0
  }

  clear() {
    this.tools.clear()
    this.notification = false
  }

  observe(event: Hook) {
    const name = event.hook_event_name
    const tool = typeof event.tool_use_id === "string" ? event.tool_use_id : String(event.tool_name)
    if (
      ["SessionStart", "UserPromptSubmit", "Stop", "StopFailure", "SessionEnd"].includes(
        String(name),
      )
    ) {
      this.clear()
    } else if (
      name === "PermissionRequest" ||
      (name === "PreToolUse" &&
        ["AskUserQuestion", "ExitPlanMode"].includes(String(event.tool_name)))
    ) {
      this.tools.add(tool)
      this.notification = false
    } else if (name === "PostToolUse" || name === "PostToolUseFailure") {
      this.tools.delete(tool)
      this.tools.delete(String(event.tool_name))
      this.notification = false
    } else if (
      name === "Notification" &&
      [
        "permission_prompt",
        "elicitation_dialog",
        "elicitation_url_dialog",
        "agent_needs_input",
      ].includes(String(event.notification_type))
    ) {
      // A notification is often a duplicate of a tracked tool's permission prompt.
      if (!this.tools.size) this.notification = true
    }
  }
}
