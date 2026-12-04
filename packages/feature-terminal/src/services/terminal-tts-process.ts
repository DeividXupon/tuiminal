import { spawn } from "node:child_process"
import { tmpdir } from "node:os"
import type { LanguageId } from "@xupon/tuiminal-core/i18n/index"
import { forceKillOwnedProcessTree } from "@xupon/tuiminal-core/process/owned-process"
import type { BuiltinTerminalTtsEngine } from "@xupon/tuiminal-core/settings/theme"

const ESPEAK_VOICES: Record<LanguageId, string> = {
  en: "en",
  es: "es",
  ja: "ja",
  "zh-CN": "cmn",
  ko: "ko",
  ru: "ru",
  "pt-BR": "pt-br",
}

const SAY_VOICES: Record<LanguageId, string> = {
  en: "Daniel",
  es: "Paulina",
  ja: "Kyoko",
  "zh-CN": "Tingting",
  ko: "Yuna",
  ru: "Milena",
  "pt-BR": "Luciana",
}

// SpeechVoiceSpeakFlags.SVSFIsNotXML keeps user text literal, including XML-like input.
const SAPI_START =
  "$ErrorActionPreference='Stop'; $voice=New-Object -ComObject SAPI.SpVoice; try { "
const SAPI_END =
  " } finally { [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($voice) }"

export function terminalTtsCommand(
  engine: BuiltinTerminalTtsEngine,
  executable: string,
  probe = false,
  language: LanguageId = "en",
) {
  if (engine === "espeak-ng")
    return [
      executable,
      ...(probe
        ? ["--version"]
        : [
            "-v",
            ESPEAK_VOICES[language],
            "-s",
            "150",
            "-p",
            "50",
            "-a",
            "100",
            "-g",
            "3",
            "--stdin",
          ]),
    ]
  if (engine === "say")
    return [
      executable,
      ...(probe ? ["-v", "?"] : ["-v", SAY_VOICES[language], "-r", "200", "-f", "-"]),
    ]
  const operation = probe
    ? "if ($voice.GetVoices().Count -eq 0) { throw 'No voices' }"
    : "[Console]::InputEncoding=[Text.UTF8Encoding]::new($false); $text=[Console]::In.ReadToEnd(); [void]$voice.Speak($text,16)"
  return [
    executable,
    "-NoLogo",
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    SAPI_START + operation + SAPI_END,
  ]
}

/** Supply speech as UTF-8 on stdin, including when a Bash wrapper calls a function. */
export function runTerminalTtsCommand(
  command: string[],
  text: string,
  signal: AbortSignal,
  timeoutMs: number,
  ownedTree = false,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(false)
    let timedOut = false
    let failed = false
    const child = spawn(command[0]!, command.slice(1), {
      cwd: tmpdir(),
      detached: ownedTree && process.platform !== "win32",
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
    })
    const stop = () => {
      if (ownedTree && child.pid) {
        forceKillOwnedProcessTree(child.pid, () => child.kill("SIGKILL"))
      } else {
        child.kill("SIGKILL")
      }
    }
    const timeout = setTimeout(() => {
      timedOut = true
      stop()
    }, timeoutMs)
    signal.addEventListener("abort", stop, { once: true })
    child.once("error", () => {
      failed = true
    })
    child.stdin.on("error", () => {
      failed = true
    })
    child.once("close", (code) => {
      clearTimeout(timeout)
      signal.removeEventListener("abort", stop)
      resolve(code === 0 && !failed && !timedOut && !signal.aborted)
    })
    child.stdin.end(text, "utf8")
  })
}
