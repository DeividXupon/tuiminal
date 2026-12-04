import { tmpdir } from "node:os"
import { getLanguage, type LanguageId } from "@xupon/tuiminal-core/i18n/index"
import {
  type BuiltinTerminalTtsEngine,
  isTerminalTtsBashFunction,
  TERMINAL_TTS_ENGINES,
  type TerminalTtsEngine,
  type TerminalTtsTarget,
} from "@xupon/tuiminal-core/settings/theme"
import { registerTerminalResource } from "./terminal-resources"
import { terminalTtsBashCommand, terminalTtsBashExecutable } from "./terminal-tts-bash"
import { runTerminalTtsCommand, terminalTtsCommand } from "./terminal-tts-process"
import { splitAgentSpeech } from "../model/agent-speech"

export type TerminalTtsAvailability = { id: TerminalTtsEngine; available: boolean }
export type TerminalTtsPlayback = "played" | "unavailable" | "failed" | "cancelled" | "invalid"

type Dependencies = {
  platform: string
  env: NodeJS.ProcessEnv
  which: (command: string) => string | null
  run: typeof runTerminalTtsCommand
}

function executable(engine: BuiltinTerminalTtsEngine, dependencies: Dependencies) {
  const { platform, env, which } = dependencies
  if (engine === "say") return platform === "darwin" ? which("/usr/bin/say") : null
  if (engine === "sapi5")
    return platform === "win32"
      ? which(
          `${env.SystemRoot ?? "C:\\Windows"}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
        )
      : null
  const found = which("espeak-ng")
  if (found || platform !== "win32") return found
  for (const root of [env.ProgramFiles, env["ProgramFiles(x86)"]]) {
    const path = root ? which(`${root}\\eSpeak NG\\espeak-ng.exe`) : null
    if (path) return path
  }
  return null
}

export function createTerminalTts(
  dependencies: Dependencies = {
    platform: process.platform,
    env: process.env,
    which: (command) => Bun.which(command, { cwd: tmpdir() }),
    run: runTerminalTtsCommand,
  },
) {
  const jobs = new Set<AbortController>()
  let pending: Promise<TerminalTtsPlayback> = Promise.resolve("cancelled")
  const probes = new Map<AbortController, Promise<TerminalTtsAvailability[]>>()
  const findBash = () =>
    terminalTtsBashExecutable(dependencies.platform, dependencies.env, dependencies.which)

  async function probe(
    id: TerminalTtsEngine,
    signal: AbortSignal,
  ): Promise<TerminalTtsAvailability> {
    try {
      if (signal.aborted) return { id, available: false }
      if (id === "custom") return { id, available: !!findBash() }
      const path = executable(id, dependencies)
      const available =
        !!path && (await dependencies.run(terminalTtsCommand(id, path, true), "", signal, 3000))
      return { id, available: available && !signal.aborted }
    } catch {
      return { id, available: false }
    }
  }

  async function perform(
    target: TerminalTtsTarget,
    text: string,
    signal: AbortSignal,
    language: LanguageId,
  ): Promise<TerminalTtsPlayback> {
    if (signal.aborted) return "cancelled"
    if (!text.trim() || text.length > 1000 || text.includes("\0")) return "invalid"
    try {
      const played = await playChunk(target, text, signal, language)
      if (played === null) return "unavailable"
      return signal.aborted ? "cancelled" : played ? "played" : "failed"
    } catch {
      return signal.aborted ? "cancelled" : "failed"
    }
  }

  function playChunk(
    target: TerminalTtsTarget,
    text: string,
    signal: AbortSignal,
    language: LanguageId,
  ) {
    if (typeof target !== "string") {
      if (!isTerminalTtsBashFunction(target.bashFunction)) return null
      const bash = findBash()
      if (!bash) return null
      return dependencies.run(
        terminalTtsBashCommand(bash, target.bashFunction),
        text,
        signal,
        30_000,
        true,
      )
    }
    if (!TERMINAL_TTS_ENGINES.some(({ id }) => id === target)) return null
    const path = executable(target, dependencies)
    return path
      ? dependencies.run(terminalTtsCommand(target, path, false, language), text, signal, 30_000)
      : null
  }

  function schedule(
    target: TerminalTtsTarget,
    chunks: string[],
    signal: AbortSignal | undefined,
    language: LanguageId,
    enabled = () => true,
  ) {
    if ([...jobs].filter((job) => !job.signal.aborted).length >= 32)
      return Promise.resolve<TerminalTtsPlayback>("cancelled")
    const controller = new AbortController()
    jobs.add(controller)
    const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
    const check = setInterval(() => {
      if (!enabled()) controller.abort()
    }, 100)
    const task = pending
      .then(async (): Promise<TerminalTtsPlayback> => {
        if (!enabled() || combined.aborted) return "cancelled"
        for (const chunk of chunks) {
          if (!enabled()) return "cancelled"
          const result = await perform(target, chunk, combined, language)
          if (result !== "played") return result
        }
        return "played"
      })
      .finally(() => {
        clearInterval(check)
        jobs.delete(controller)
      })
    pending = task
    return task
  }

  return {
    async discover(signal?: AbortSignal): Promise<TerminalTtsAvailability[]> {
      const controller = new AbortController()
      const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
      const ids: TerminalTtsEngine[] = [...TERMINAL_TTS_ENGINES.map(({ id }) => id), "custom"]
      const result = Promise.all(ids.map((id) => probe(id, combined)))
      probes.set(controller, result)
      try {
        const found = await result
        return combined.aborted ? ids.map((id) => ({ id, available: false })) : found
      } finally {
        probes.delete(controller)
      }
    },
    play(target: TerminalTtsTarget, text: string, signal?: AbortSignal) {
      for (const job of jobs) job.abort()
      return schedule(target, [text], signal, getLanguage())
    },
    enqueue(
      target: TerminalTtsTarget,
      text: string,
      signal: AbortSignal,
      language: LanguageId,
      enabled: () => boolean,
    ) {
      const chunks = splitAgentSpeech(Array.from(text).slice(0, 40_000).join(""))
      if (!chunks.length) return Promise.resolve<TerminalTtsPlayback>("invalid")
      return schedule(target, chunks, signal, language, enabled)
    },
    async stop() {
      for (const job of jobs) job.abort()
      for (const controller of probes.keys()) controller.abort()
      await Promise.all([pending, ...probes.values()])
    },
  }
}

const tts = createTerminalTts()
registerTerminalResource(tts)
export const discoverTerminalTtsEngines = tts.discover
export const previewTerminalTts = tts.play
export const enqueueTerminalTts = tts.enqueue
