import { win32 } from "node:path"

export function terminalTtsBashExecutable(
  platform: string,
  env: NodeJS.ProcessEnv,
  which: (command: string) => string | null,
) {
  if (platform === "darwin") return which("/bin/bash")
  if (platform === "linux") return which("/usr/bin/bash") ?? which("/bin/bash")
  if (platform !== "win32") return null

  for (const root of [env.ProgramW6432, env.ProgramFiles, env["ProgramFiles(x86)"]]) {
    if (!root || !win32.isAbsolute(root)) continue
    const bash = which(win32.join(root, "Git", "bin", "bash.exe"))
    if (bash) return bash
  }
  const local = env.LOCALAPPDATA
  return local && win32.isAbsolute(local)
    ? which(win32.join(local, "Programs", "Git", "bin", "bash.exe"))
    : null
}

const SPEAK = [
  "IFS= builtin read -r -d '' tuiminal_tts_speech_text || true",
  'if [[ -r ~/.bashrc ]]; then builtin source ~/.bashrc "$@" </dev/null; fi',
  'builtin declare -F -- "$1" >/dev/null || exit 127',
  "builtin set +m",
  '"$1" "$tuiminal_tts_speech_text"',
].join("\n")

export function terminalTtsBashCommand(executable: string, name: string) {
  return [executable, "--noprofile", "--norc", "-ic", SPEAK, "tuiminal-tts", name]
}
