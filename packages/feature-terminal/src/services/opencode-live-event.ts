import { type OpenCodeActivity, type OpenCodeHydration, openCodeObject } from "./opencode-api"
import {
  openCodeEventActivity,
  openCodeEventState,
  openCodeEventTool,
  openCodeToolActivity,
  unwrapOpenCodeEvent,
} from "./opencode-events"

export type OpenCodeLiveState = Pick<
  OpenCodeHydration,
  "activity" | "state" | "waitingOnApproval"
> & {
  toolActivities: Map<string, OpenCodeActivity>
  pendingInputs: Set<string>
  settled: boolean
}

function observeInput(observed: OpenCodeLiveState, value: unknown, type: unknown) {
  const event = unwrapOpenCodeEvent(value)
  const data = openCodeObject(event?.properties) ?? openCodeObject(event?.data)
  const form = openCodeObject(data?.form)
  const id = data?.requestID ?? data?.formID ?? data?.id ?? form?.id
  const family = String(type).split(".")[0]
  const key = `${family}:${typeof id === "string" ? id : "unknown"}`
  if (["permission.asked", "question.asked", "form.created"].includes(String(type))) {
    observed.pendingInputs.add(key)
  } else if (
    [
      "permission.replied",
      "permission.updated",
      "question.replied",
      "question.rejected",
      "form.replied",
      "form.cancelled",
    ].includes(String(type))
  ) {
    const removed = observed.pendingInputs.delete(key)
    const legacy = observed.pendingInputs.delete(`${family}:unknown`)
    if ((removed || legacy) && observed.state === "blocked") observed.state = "working"
  }
}

function rememberToolActivity(observed: OpenCodeLiveState, id: string, name: string) {
  const activity = openCodeToolActivity(name)
  if (!activity) return
  observed.toolActivities.set(id, activity)
  if (observed.toolActivities.size <= 64) return
  const oldest = observed.toolActivities.keys().next().value
  if (oldest) observed.toolActivities.delete(oldest)
}

export function applyOpenCodeLiveEvent(
  observed: OpenCodeLiveState,
  value: unknown,
  eventType: unknown,
) {
  const state = openCodeEventState(value)
  observeInput(observed, value, eventType)
  if (state) {
    observed.state = state
    if (state === "working") observed.settled = false
    else if (state === "done" || state === "unknown") observed.settled = true
  }

  const tool = openCodeEventTool(value)
  if (tool?.id && tool.name) rememberToolActivity(observed, tool.id, tool.name)
  const activity = openCodeEventActivity(
    value,
    tool?.id ? (observed.toolActivities.get(tool.id) ?? null) : null,
  )
  if (tool?.terminal && tool.id) observed.toolActivities.delete(tool.id)
  if (activity) {
    observed.activity = activity
    observed.state = "working"
    observed.settled = false
  } else if (observed.state !== "working") observed.activity = null
  if (state === "done" || state === "idle" || state === "unknown") {
    observed.toolActivities.clear()
    observed.pendingInputs.clear()
  }
  observed.waitingOnApproval = observed.pendingInputs.size > 0
  if (observed.waitingOnApproval) observed.state = "blocked"
}
