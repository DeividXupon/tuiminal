import { afterEach, expect, test } from "bun:test"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import {
  DEFAULT_TERMINAL_TTS,
  normalizeTerminalTts,
} from "../packages/core/src/settings/terminal-tts"
import {
  getUiSettings,
  initializeUiSettings,
  resetUiSettings,
  updateUiSettings,
} from "../packages/core/src/settings/theme"
import { createTerminalTts } from "../packages/feature-terminal/src/services/terminal-tts"
import { terminalTtsBashExecutable } from "../packages/feature-terminal/src/services/terminal-tts-bash"
import {
  runTerminalTtsCommand,
  terminalTtsCommand,
} from "../packages/feature-terminal/src/services/terminal-tts-process"
import { TERMINAL_TTS_MESSAGES } from "../packages/core/src/i18n/terminal-tts-catalog"
import { translateUi } from "../packages/core/src/i18n/index"

const settings = initializeUiSettings()
afterEach(() => {
  updateUiSettings(settings)
})

test("TTS starts disabled, validates old settings, persists independent events and clones values", () => {
  expect(normalizeTerminalTts(undefined)).toEqual(DEFAULT_TERMINAL_TTS)
  expect(normalizeTerminalTts({ engine: "constructor", question: "true", completed: 1 })).toEqual(
    DEFAULT_TERMINAL_TTS,
  )
  const chosen = { engine: "sapi5", question: true, completed: false } as const
  expect(updateUiSettings({ terminalTts: chosen }).error).toBeNull()
  expect(initializeUiSettings().terminalTts).toEqual(chosen)
  getUiSettings().terminalTts.question = false
  const changed = updateUiSettings({ palette: "nord" })
  changed.settings.terminalTts.engine = null
  expect(getUiSettings().terminalTts).toEqual(chosen)
  expect(resetUiSettings().settings.terminalTts).toEqual(DEFAULT_TERMINAL_TTS)
})

test.each(["linux", "darwin", "win32"])(
  "detects supported engines on %s with silent probes",
  async (platform) => {
    const calls: string[][] = []
    const tts = createTerminalTts({
      platform,
      env: {},
      which: (command) => command,
      run: async (command, text, _signal, timeout) => {
        calls.push(command)
        expect(text).toBe("")
        expect(timeout).toBe(3000)
        return true
      },
    })
    const available = (await tts.discover())
      .filter((engine) => engine.available)
      .map((engine) => engine.id)
    expect(available).toEqual(
      platform === "linux"
        ? ["espeak-ng", "custom"]
        : platform === "darwin"
          ? ["espeak-ng", "say", "custom"]
          : ["espeak-ng", "sapi5"],
    )
    expect(calls[0]).toEqual(["espeak-ng", "--version"])
    if (platform === "win32") expect(calls[1]!.at(-1)).toContain("GetVoices().Count")
    if (platform === "darwin") expect(calls[1]).toEqual(["/usr/bin/say", "-v", "?"])
  },
)

test("finds Windows eSpeak installations outside PATH and rejects failed probes", async () => {
  const installed = "C:\\Program Files\\eSpeak NG\\espeak-ng.exe"
  let healthy = false
  const tts = createTerminalTts({
    platform: "win32",
    env: { ProgramFiles: "C:\\Program Files" },
    which: (command) => (command === installed ? installed : null),
    run: async () => healthy,
  })
  expect((await tts.discover()).every((engine) => !engine.available)).toBe(true)
  healthy = true
  expect((await tts.discover())[0]?.available).toBe(true)
  expect(await tts.play("sapi5", "test")).toBe("unavailable")
})

test("only a valid personal Bash function name is saved", () => {
  const custom = {
    engine: "custom",
    question: true,
    completed: false,
    bashFunction: "my_voice",
  } as const
  expect(updateUiSettings({ terminalTts: custom }).error).toBeNull()
  expect(initializeUiSettings().terminalTts).toEqual(custom)
  for (const bashFunction of ["", "x y", "ex\n", "1tts", "x; exit", 42]) {
    expect(normalizeTerminalTts({ ...custom, bashFunction })).toEqual({
      engine: "custom",
      question: true,
      completed: false,
    })
  }
})

test("custom detection checks trusted Bash locations without loading shell configuration", async () => {
  const bash = "C:\\Program Files\\Git\\bin\\bash.exe"
  const calls: { command: string[]; text: string }[] = []
  const tts = createTerminalTts({
    platform: "win32",
    env: { ProgramFiles: "C:\\Program Files" },
    which: (command) => (command === bash ? command : null),
    run: async (command, text) => {
      calls.push({ command, text })
      return true
    },
  })
  expect((await tts.discover()).at(-1)).toEqual({ id: "custom", available: true })
  expect(calls).toEqual([])
  expect(await tts.play({ bashFunction: "exit; ex" }, "test")).toBe("unavailable")
  expect(calls).toEqual([])
  expect(await tts.play({ bashFunction: "ex" }, "test")).toBe("played")
  expect(calls[0]?.command.at(-1)).toBe("ex")
  expect(calls[0]?.text).toBe("test")

  const missing = createTerminalTts({
    platform: "win32",
    env: {},
    which: () => null,
    run: async () => {
      throw new Error("Unexpected launch")
    },
  })
  expect(await missing.play({ bashFunction: "ex" }, "test")).toBe("unavailable")
})

const testBash = terminalTtsBashExecutable(process.platform, process.env, Bun.which)
test.skipIf(!testBash)(
  "real Bash calls only a configured function with one literal argument",
  async () => {
    const fixtureHome = process.env.HOME
    if (!fixtureHome || !basename(dirname(fixtureHome)).startsWith("tuiminal-tests-")) {
      throw new Error("Bash test requires the isolated test home")
    }
    const rc = join(fixtureHome, ".bashrc")
    const ready = `${rc}.ready`
    writeFileSync(
      rc,
      [
        'voice() { printf "%s\\0" "$#" "$1" "$TUIMINAL_TTS_TEST_CREDENTIAL" > "${BASH_SOURCE[0]}.out"; }',
        "broken() { return 1; }",
        'hold() { ( printf ready > "${BASH_SOURCE[0]}.ready"; sleep 5 ); }',
        "read -r ignored || true",
        "export TUIMINAL_TTS_TEST_CREDENTIAL=fixture",
      ].join("\n") + "\n",
      { flag: "wx" },
    )
    const tts = createTerminalTts({
      platform: process.platform,
      env: process.env,
      which: (path) => (path === testBash ? path : null),
      run: runTerminalTtsCommand,
    })
    try {
      const text = '-n "Olá 世界" $(exit) `literal` $HOME ;\nsegunda linha\n'
      expect(await tts.play({ bashFunction: "voice" }, text)).toBe("played")
      expect(readFileSync(`${rc}.out`, "utf8")).toBe(`1\0${text}\0fixture\0`)
      expect(await tts.play({ bashFunction: "printf" }, text)).toBe("failed")
      expect(await tts.play({ bashFunction: "broken" }, text)).toBe("failed")
      const controller = new AbortController()
      const holding = tts.play({ bashFunction: "hold" }, text, controller.signal)
      try {
        const deadline = Date.now() + 3000
        while (!existsSync(ready) && Date.now() < deadline) await Bun.sleep(10)
        expect(existsSync(ready)).toBe(true)
      } finally {
        controller.abort()
        expect(await holding).toBe("cancelled")
      }
      expect(await tts.play({ bashFunction: "voice" }, "retry")).toBe("played")
    } finally {
      await tts.stop()
      for (const path of [rc, `${rc}.out`, ready]) rmSync(path, { force: true })
    }
  },
)

test("speech remains literal stdin for every engine and invalid input never spawns", async () => {
  const text = '-f $(whoami) `test` "Olá 世界" <voice> & %PATH%'
  const received: string[] = []
  const tts = createTerminalTts({
    platform: "win32",
    env: {},
    which: (command) => command,
    run: async (command, value) => {
      expect(command.join(" ")).not.toContain(text)
      received.push(value)
      return true
    },
  })
  for (const engine of ["espeak-ng", "sapi5"] as const)
    expect(await tts.play(engine, text)).toBe("played")
  for (const value of [" ", "x".repeat(1001), "a\0b"])
    expect(await tts.play("espeak-ng", value)).toBe("invalid")
  expect(received).toEqual([text, text])
  expect(terminalTtsCommand("sapi5", "powershell.exe").at(-1)).toContain("Speak($text,16)")
  expect(terminalTtsCommand("say", "/usr/bin/say")).toEqual([
    "/usr/bin/say",
    "-v",
    "Daniel",
    "-r",
    "200",
    "-f",
    "-",
  ])
})

test.each(["say", "espeak-ng"] as const)(
  "%s speech follows the active UI language with fixed settings and literal text",
  async (engine) => {
    const calls: { command: string[]; text: string }[] = []
    const tts = createTerminalTts({
      platform: "darwin",
      env: {},
      which: (command) => command,
      run: async (command, text) => {
        calls.push({ command, text })
        return true
      },
    })
    for (const [language, sayVoice, espeakVoice, text] of [
      ["en", "Daniel", "en", "Hello, the process has finished."],
      ["es", "Paulina", "es", "Hola, el proceso ha finalizado."],
      ["ja", "Kyoko", "ja", "こんにちは。処理が完了しました。"],
      ["zh-CN", "Tingting", "cmn", "你好，任务已完成。"],
      ["ko", "Yuna", "ko", "안녕하세요. 작업이 완료되었습니다."],
      ["ru", "Milena", "ru", "Привет, процесс завершён."],
      ["pt-BR", "Luciana", "pt-br", "Olá, o processo foi finalizado."],
    ] as const) {
      updateUiSettings({ language })
      const playback = tts.play(engine, text)
      // A preference change while waiting for a previous child must not change this request.
      updateUiSettings({ language: "en" })
      expect(await playback).toBe("played")
      expect(calls.at(-1)).toEqual({
        command:
          engine === "say"
            ? ["/usr/bin/say", "-v", sayVoice, "-r", "200", "-f", "-"]
            : [
                "espeak-ng",
                "-v",
                espeakVoice,
                "-s",
                "150",
                "-p",
                "50",
                "-a",
                "100",
                "-g",
                "3",
                "--stdin",
              ],
        text,
      })
    }
    await tts.stop()
  },
)

test("replacement and stop await owned playback; failure permits retry", async () => {
  const calls: string[] = []
  let started!: () => void
  const ready = new Promise<void>((resolve) => {
    started = resolve
  })
  const tts = createTerminalTts({
    platform: "linux",
    env: {},
    which: (command) => command,
    run: async (_command, value, signal) => {
      calls.push(value)
      if (value === "first") {
        started()
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        )
        calls.push("retired")
        return false
      }
      return value !== "fail"
    },
  })
  const first = tts.play("espeak-ng", "first")
  await ready
  expect(await tts.play("espeak-ng", "next")).toBe("played")
  expect(await first).toBe("cancelled")
  expect(calls).toEqual(["first", "retired", "next"])
  expect(await tts.play("espeak-ng", "fail")).toBe("failed")
  expect(await tts.play("espeak-ng", "retry")).toBe("played")
  const cancelled = tts.play("espeak-ng", "never")
  await tts.stop()
  expect(await cancelled).toBe("cancelled")
  expect(calls).not.toContain("never")
})

test("real subprocess receives UTF-8 literally and a bounded process is retired", async () => {
  const directory = mkdtempSync(join(tmpdir(), "tuiminal-tts-test-"))
  try {
    const file = join(directory, "text.txt")
    const text = "Olá 世界 $(exit) `literal` <voice>"
    expect(
      await runTerminalTtsCommand(
        [process.execPath, "-e", "await Bun.write(process.argv[1], await Bun.stdin.text())", file],
        text,
        new AbortController().signal,
        3000,
      ),
    ).toBe(true)
    expect(readFileSync(file, "utf8")).toBe(text)
    expect(
      await runTerminalTtsCommand(
        [process.execPath, "-e", "setInterval(() => {}, 1000)"],
        "",
        new AbortController().signal,
        50,
      ),
    ).toBe(false)
    expect(
      await runTerminalTtsCommand(
        [join(directory, "missing")],
        "text",
        new AbortController().signal,
        100,
      ),
    ).toBe(false)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test("shutdown cancels and awaits all discovery probes without reporting stale availability", async () => {
  let running = 0
  const tts = createTerminalTts({
    platform: "darwin",
    env: {},
    which: (command) => command,
    run: async (_command, _text, signal) => {
      running += 1
      await new Promise<void>((resolve) =>
        signal.addEventListener("abort", () => resolve(), { once: true }),
      )
      running -= 1
      return true
    },
  })
  const discovery = tts.discover()
  expect(running).toBe(2)
  await tts.stop()
  expect(running).toBe(0)
  expect((await discovery).every((engine) => !engine.available)).toBe(true)
  expect((await tts.discover(AbortSignal.abort())).every((engine) => !engine.available)).toBe(true)
})

test("TTS fixed text is localized in all supported languages", () => {
  for (const row of TERMINAL_TTS_MESSAGES) {
    for (const [index, language] of (["en", "es", "ja", "zh-CN", "ko"] as const).entries())
      expect(translateUi(row[0], language)).toBe(row[index + 1]!)
    expect(translateUi(row[0], "ru")).not.toBe(row[0])
  }
})
