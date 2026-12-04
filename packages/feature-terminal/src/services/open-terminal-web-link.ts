import { spawn } from "node:child_process"

export function openTerminalWebLink(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") return
  const [program, ...args]: [string, ...string[]] =
    process.platform === "darwin"
      ? ["open", url.href]
      : process.platform === "win32"
        ? ["rundll32.exe", "url.dll,FileProtocolHandler", url.href]
        : ["xdg-open", url.href]
  const child = spawn(program, args, { detached: true, stdio: "ignore" })
  child.on("error", () => undefined)
  child.unref()
}
