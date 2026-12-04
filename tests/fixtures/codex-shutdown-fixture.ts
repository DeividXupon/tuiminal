import { appendFileSync } from "node:fs"

/** Synthetic Codex protocol peer; the loopback listener represents a conversation lock. */
export function codexShutdownFixture(mode: string, record: string, lockPort: number) {
  const args = process.argv.slice(2)
  if (args.includes("--version")) {
    console.log("codex-cli 0.163.0")
    return
  }
  if (args[0] !== "app-server") {
    const socket = new WebSocket(args[args.indexOf("--remote") + 1]!)
    process.stdin.setRawMode(true)
    process.stdin.on("data", () => {})
    socket.addEventListener("open", () => {
      socket.send(
        JSON.stringify({ id: 1, method: "thread/resume", params: { threadId: "fixture" } }),
      )
    })
    socket.addEventListener("message", ({ data }) => {
      const response = JSON.parse(String(data))
      if (response.id !== 1) return
      console.log(response.error ? "CONVERSATION_LOCKED" : "CONVERSATION_READY")
    })
    return
  }
  if (mode === "wrapper" && !args.includes("--native")) {
    // The launcher exits on SIGTERM; its server child deliberately ignores it.
    const child = Bun.spawn([process.execPath, process.argv[1]!, ...args, "--native"], {
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
    })
    appendFileSync(record, `${JSON.stringify({ kind: "launcher", pid: process.pid })}\n`)
    void child.exited.then(() => process.exit(0))
    return
  }
  process.on("SIGTERM", () => {})
  const url = new URL(args[args.indexOf("--listen") + 1]!)
  let lock: Bun.TCPSocketListener<undefined> | undefined
  Bun.serve({
    hostname: "127.0.0.1",
    port: Number(url.port),
    fetch(request, server) {
      if (new URL(request.url).pathname === "/readyz") return new Response("ready")
      if (server.upgrade(request)) return
      return new Response("Upgrade required", { status: 426 })
    },
    websocket: {
      message(socket, frame) {
        const request = JSON.parse(String(frame))
        if (!request.id) return
        if (request.method === "thread/resume" && !lock) {
          try {
            lock = Bun.listen({ hostname: "127.0.0.1", port: lockPort, socket: { data() {} } })
          } catch {
            socket.send(JSON.stringify({ id: request.id, error: { message: "Already open" } }))
            return
          }
        }
        socket.send(
          JSON.stringify({ id: request.id, result: { thread: { id: "fixture" }, data: [] } }),
        )
      },
    },
  })
  appendFileSync(
    record,
    `${JSON.stringify({ kind: "server", pid: process.pid, url: url.toString() })}\n`,
  )
}
