import { afterEach, expect, test } from "bun:test"
import { initializeUiSettings, updateUiSettings } from "../packages/core/src/settings/theme"
import { AGENT_COLOR_NAMES } from "../packages/feature-terminal/src/model/agent-colors"
import { splitAgentSpeech } from "../packages/feature-terminal/src/model/agent-speech"
import { createAgentSpeechObserver } from "../packages/feature-terminal/src/services/agent-speech"
import { createTerminalTts } from "../packages/feature-terminal/src/services/terminal-tts"

const settings = initializeUiSettings()
afterEach(() => {
  updateUiSettings(settings)
  process.env.TUIMINAL_AGENT_TTS = "0"
})

test("automatic speech honors independent settings, color, current language and event identity", () => {
  process.env.TUIMINAL_AGENT_TTS = "1"
  updateUiSettings({
    language: "pt-BR",
    terminalTts: { engine: "espeak-ng", question: false, completed: false },
  })
  const calls: { text: string; language: string; enabled: () => boolean }[] = []
  const controller = new AbortController()
  const speak = createAgentSpeechObserver(
    () => "#A1CAF1",
    controller.signal,
    async (_engine, text, _signal, language, enabled) => {
      calls.push({ text, language, enabled })
      return "played"
    },
  )
  speak({ id: "disabled", kind: "completed", text: "Disabled" })
  expect(calls).toHaveLength(0)
  updateUiSettings({ terminalTts: { engine: "espeak-ng", question: true, completed: false } })
  const question = { id: "q1", kind: "question", text: "Qual opção?" } as const
  speak(question)
  speak(question)
  speak({ id: "off", kind: "completed", text: "Not enabled" })
  expect(calls.map((call) => call.text)).toEqual(["Azul claro falando: Qual opção?"])
  speak({ id: "approval", kind: "approval", text: "bun test" })
  expect(calls.at(-1)?.text).toBe("Azul claro falando: Aprovação necessária. bun test")
  updateUiSettings({
    language: "en",
    terminalTts: { engine: "espeak-ng", question: false, completed: true },
  })
  expect(calls[0]?.enabled()).toBe(false)
  speak({ id: "answer", kind: "completed", text: "Done." })
  expect(calls.at(-1)).toMatchObject({ text: "Light blue speaking: Done.", language: "en" })
  controller.abort()
  expect(calls.at(-1)?.enabled()).toBe(false)
  speak({ id: "closed", kind: "completed", text: "Never" })
  expect(calls).toHaveLength(3)
})

test("every reserved color has a distinct spoken name", () => {
  expect(Object.keys(AGENT_COLOR_NAMES)).toHaveLength(20)
  expect(new Set(Object.values(AGENT_COLOR_NAMES)).size).toBe(20)
})

test("custom speech captures the personal function and becomes stale when it changes", () => {
  process.env.TUIMINAL_AGENT_TTS = "1"
  const custom = {
    engine: "custom",
    question: true,
    completed: false,
    bashFunction: "voice",
  } as const
  updateUiSettings({ terminalTts: custom })
  const calls: Parameters<ReturnType<typeof createTerminalTts>["enqueue"]>[] = []
  const speak = createAgentSpeechObserver(
    () => undefined,
    new AbortController().signal,
    async (...args) => {
      calls.push(args)
      return "played"
    },
  )
  speak({ id: "q1", kind: "question", text: "Question" })
  speak({ id: "done", kind: "completed", text: "Complete" })
  expect(calls).toHaveLength(1)
  expect(calls[0]?.[0]).toEqual({ bashFunction: "voice" })
  expect(calls[0]?.[4]()).toBe(true)
  updateUiSettings({ terminalTts: { ...custom, bashFunction: "next_voice" } })
  expect(calls[0]?.[4]()).toBe(false)
  speak({ id: "q2", kind: "approval", text: "Approval" })
  expect(calls[1]?.[0]).toEqual({ bashFunction: "next_voice" })
})

test("queued agents finish in order, keep all long text and capture their voice language", async () => {
  let release!: () => void
  let started!: () => void
  const ready = new Promise<void>((resolve) => {
    started = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const calls: { command: string[]; text: string }[] = []
  const tts = createTerminalTts({
    platform: "linux",
    env: {},
    which: (command) => command,
    run: async (command, text) => {
      calls.push({ command, text })
      if (calls.length === 1) {
        started()
        await gate
      }
      return true
    },
  })
  try {
    const text = `Azul claro falando: ${"Olá 世界. ".repeat(180)}Fim.`
    const first = tts.enqueue("espeak-ng", text, new AbortController().signal, "pt-BR", () => true)
    await ready
    const second = tts.enqueue(
      "espeak-ng",
      "Purple speaking: Second.",
      new AbortController().signal,
      "en",
      () => true,
    )
    expect(calls).toHaveLength(1)
    release()
    expect(await first).toBe("played")
    expect(await second).toBe("played")
    expect(
      calls
        .slice(0, -1)
        .map((call) => call.text)
        .join(" "),
    ).toBe(text.trim())
    expect(calls.slice(0, -1).every((call) => call.command[2] === "pt-br")).toBe(true)
    expect(calls.at(-1)).toMatchObject({ text: "Purple speaking: Second." })
    expect(calls.at(-1)?.command[2]).toBe("en")
  } finally {
    release()
    await tts.stop()
  }
})

test("disabled speech cancels the owned child and allows the next agent to speak", async () => {
  let enabled = true
  let started!: () => void
  const ready = new Promise<void>((resolve) => {
    started = resolve
  })
  const calls: string[] = []
  const tts = createTerminalTts({
    platform: "linux",
    env: {},
    which: (command) => command,
    run: async (_command, text, signal) => {
      calls.push(text)
      if (text === "First") {
        started()
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        )
        return false
      }
      return true
    },
  })
  try {
    const first = tts.enqueue(
      "espeak-ng",
      "First",
      new AbortController().signal,
      "en",
      () => enabled,
    )
    await ready
    const closed = new AbortController()
    const skipped = tts.enqueue("espeak-ng", "Closed", closed.signal, "en", () => true)
    closed.abort()
    const next = tts.enqueue("espeak-ng", "Second", new AbortController().signal, "en", () => true)
    enabled = false
    expect(await first).toBe("cancelled")
    expect(await skipped).toBe("cancelled")
    expect(await next).toBe("played")
    expect(calls).toEqual(["First", "Second"])
  } finally {
    await tts.stop()
  }
})

test("speech chunks preserve Unicode and never exceed one process's input bound", () => {
  const text = "こんにちは。你好！😀".repeat(150)
  const chunks = splitAgentSpeech(text)
  expect(chunks.join("")).toBe(text)
  expect(chunks.every((chunk) => chunk.length <= 600)).toBe(true)
  expect(chunks.some((chunk) => /[\uD800-\uDBFF]$/u.test(chunk))).toBe(false)
})
