export const OBSERVED_HOOKS = [
  "SessionStart",
  "UserPromptSubmit",
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PermissionRequest",
  "Notification",
  "Stop",
  "SessionEnd",
] as const

/**
 * MessageDisplay (Claude Code 2.1.152+) holds each displayed text chunk until its hook
 * answers, so its shorter timeout bounds a stalled SSH tunnel.
 */
export function claudeHookSettings(
  url: string,
  options: { messageDisplay?: boolean; backgroundInPlace?: boolean } = {},
) {
  const handler = { type: "http", url, timeout: 2 }
  const hooks: Record<string, unknown> = Object.fromEntries(
    OBSERVED_HOOKS.map((event) => [event, [{ hooks: [{ ...handler }] }]]),
  )
  if (options.messageDisplay) hooks.MessageDisplay = [{ hooks: [{ ...handler, timeout: 1 }] }]
  return JSON.stringify({
    hooks,
    ...(options.backgroundInPlace ? { worktree: { bgIsolation: "none" } } : {}),
  })
}

/** Persistent workers must not retain a hook URL owned by one disposable attachment. */
export function claudeBackgroundSettings() {
  return JSON.stringify({ worktree: { bgIsolation: "none" } })
}
