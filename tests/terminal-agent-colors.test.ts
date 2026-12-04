import { expect, test } from "bun:test"
import { COLORS } from "../packages/core/src/settings/theme"
import type { AgentStatus } from "../packages/feature-terminal/src/model/agent-state"
import {
  AGENT_COLORS,
  assignAgentColors,
} from "../packages/feature-terminal/src/rendering/agent-colors"
import { agentPresentation } from "../packages/feature-terminal/src/rendering/agent-presentation"

const agent: AgentStatus = {
  key: "codex",
  label: "Codex",
  profile: "codex",
  state: "working",
  activity: "coding",
}
const session = (id: string) => ({ id, folderId: "terminal", agent })

test("assigns the twenty colors in order, skipping ordinary and hidden external terminals", () => {
  const agents = AGENT_COLORS.map((_, index) => session(String(index)))
  const colors = assignAgentColors(
    [
      { ...session("shell"), agent: null },
      { ...session("external"), folderId: "others" },
      ...agents,
    ],
    new Map(),
  )
  expect([...colors.values()]).toEqual([...AGENT_COLORS])
  expect(new Set(colors.values()).size).toBe(20)
})

test("closing the first agent preserves the second agent's purple and frees yellow", () => {
  const first = session("first")
  const second = session("second")
  const initial = assignAgentColors([first, second], new Map())
  const closed = assignAgentColors([second], initial)
  expect([...closed]).toEqual([[second.id, "#875692"]])
  const reopened = assignAgentColors([second, session("third")], closed)
  expect([...reopened]).toEqual([
    [second.id, "#875692"],
    ["third", "#F3C300"],
  ])
})

test("keeps identity through reordering, idle, metadata replacement and temporary agent loss", () => {
  const first = session("first")
  const second = session("second")
  const initial = assignAgentColors([first, second], new Map())
  const updated = assignAgentColors(
    [
      { ...second, agent: { ...agent, key: "new-process", state: "idle" } },
      { ...first, agent: null },
      session("third"),
    ],
    initial,
  )
  expect(updated.get(first.id)).toBe("#F3C300")
  expect(updated.get(second.id)).toBe("#875692")
  expect(updated.get("third")).toBe("#F38400")
  const resumed = assignAgentColors([first, second], updated)
  expect(resumed).toEqual(initial)
  expect(assignAgentColors([], resumed).size).toBe(0)
})

test("reserves colors supplied by the workspace before assigning new sidebar rows", () => {
  const colors = assignAgentColors(
    [session("new"), { ...session("existing"), agentColor: "#F3C300" }],
    new Map(),
  )
  expect(colors.get("existing")).toBe("#F3C300")
  expect(colors.get("new")).toBe("#875692")
})

test("exceeding twenty agents reuses colors evenly without changing existing assignments", () => {
  const agents = Array.from({ length: 22 }, (_, index) => session(String(index)))
  const colors = assignAgentColors(agents, new Map())
  expect([...colors.values()]).toEqual([...AGENT_COLORS, "#F3C300", "#875692"])
  const remaining = agents.filter(({ id }) => id !== "0" && id !== "2")
  const next = assignAgentColors([...remaining, session("next")], colors)
  expect(next.get("next")).toBe("#F38400")
  for (const { id } of remaining) expect(next.get(id)).toBe(colors.get(id))
})

test("uses identity for active and idle statuses while unknown stays neutral", () => {
  for (const state of ["working", "blocked", "done", "idle"] as const)
    expect(agentPresentation(state, 0, null, "#875692").color).toBe("#875692")
  expect(agentPresentation("unknown", 0, null, "#875692").color).toBe(COLORS.muted)
})
