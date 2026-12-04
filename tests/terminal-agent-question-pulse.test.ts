import { expect, test } from "bun:test"
import {
  agentQuestionBackground,
  agentQuestionPulse,
} from "../packages/feature-terminal/src/rendering/agent-question-pulse"

test("questions fade smoothly through three fast cycles and then slow cycles", () => {
  for (const elapsed of [0, 200, 400, 600, 1800, 3000])
    expect(agentQuestionPulse(elapsed)).toBeCloseTo(1)
  for (const elapsed of [100, 300, 500, 1200, 2400])
    expect(agentQuestionPulse(elapsed)).toBeCloseTo(0)
  for (const elapsed of [50, 150, 900, 1500]) expect(agentQuestionPulse(elapsed)).toBeCloseTo(0.5)
  const falling = [600, 750, 900, 1050, 1200].map(agentQuestionPulse)
  const rising = [1200, 1350, 1500, 1650, 1800].map(agentQuestionPulse)
  for (let i = 1; i < falling.length; i++) {
    expect(falling[i]).toBeLessThan(falling[i - 1] ?? 0)
    expect(rising[i]).toBeGreaterThan(rising[i - 1] ?? 0)
  }
  expect(agentQuestionPulse(599)).toBeCloseTo(agentQuestionPulse(600), 3)
})

test("question backgrounds use only an eight-percent tint on dark and light surfaces", () => {
  expect(agentQuestionBackground("#F3C300", "#202020")).toBe("#312d1d")
  expect(agentQuestionBackground("#F3C300", "#FFFFFF")).toBe("#fefaeb")
  expect(agentQuestionBackground("#875692", "#202020")).toBe("#282429")
  expect(agentQuestionBackground("#2B3D26", "#202020")).toBe("#212220")
  expect(agentQuestionBackground("#F3C300", "#202020", 0)).toBe("#202020")
  expect(agentQuestionBackground("#F3C300", "#202020", 0.5)).toBe("#28271f")
})
