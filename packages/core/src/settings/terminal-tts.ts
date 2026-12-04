export const TERMINAL_TTS_ENGINES = [
  { id: "espeak-ng", label: "eSpeak NG", estimatedLatency: "5–50 ms", recommended: true },
  { id: "say", label: "macOS say", estimatedLatency: "50–200 ms", recommended: false },
  { id: "sapi5", label: "Microsoft SAPI 5", estimatedLatency: "50–300 ms", recommended: false },
] as const

export type BuiltinTerminalTtsEngine = (typeof TERMINAL_TTS_ENGINES)[number]["id"]
export type TerminalTtsEngine = BuiltinTerminalTtsEngine | "custom"
export type TerminalTtsTarget = BuiltinTerminalTtsEngine | { bashFunction: string }
export type TerminalTtsSettings = {
  engine: TerminalTtsEngine | null
  question: boolean
  completed: boolean
  bashFunction?: string
}

export const DEFAULT_TERMINAL_TTS: TerminalTtsSettings = {
  engine: null,
  question: false,
  completed: false,
}

export function isTerminalTtsBashFunction(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/u.test(value)
}

export function terminalTtsTarget(settings: TerminalTtsSettings): TerminalTtsTarget | null {
  if (settings.engine !== "custom") return settings.engine
  return settings.bashFunction ? { bashFunction: settings.bashFunction } : null
}

export function normalizeTerminalTts(value: unknown): TerminalTtsSettings {
  const settings = value && typeof value === "object" ? (value as Partial<TerminalTtsSettings>) : {}
  return {
    engine:
      settings.engine === "custom"
        ? "custom"
        : (TERMINAL_TTS_ENGINES.find(({ id }) => id === settings.engine)?.id ?? null),
    question: settings.question === true,
    completed: settings.completed === true,
    ...(isTerminalTtsBashFunction(settings.bashFunction) && {
      bashFunction: settings.bashFunction,
    }),
  }
}
