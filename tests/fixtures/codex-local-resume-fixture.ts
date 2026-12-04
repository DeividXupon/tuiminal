import { appendFileSync } from "node:fs"

type Request = { id?: string; method: string; params?: Record<string, unknown> }

function listResponse(mode: string, request: Request) {
  const indexed = request.params?.useStateDbOnly === true
  if (mode === "unsupported-index" && request.params && "useStateDbOnly" in request.params)
    return { error: { code: -32602, message: "unknown field useStateDbOnly" } }
  // Simulate a history whose scan cannot finish within the listing deadline.
  if (mode === "slow-scan" && !indexed) return null
  if (mode === "index-unavailable" && indexed)
    return { error: { code: -32603, message: "state DB unavailable for thread listing" } }
  if (mode === "empty-index" && indexed) return { result: { data: [], nextCursor: null } }

  const rows = [
    { id: "local-current", modelProvider: "current", recencyAt: 20 },
    { id: "local-previous", modelProvider: "previous", recencyAt: 10 },
  ]
  // The official server defaults to its configured model provider when omitted.
  const providers = (request.params?.modelProviders ?? ["current"]) as string[]
  const eligible = rows.filter((row) => !providers.length || providers.includes(row.modelProvider))
  const offset = Number(request.params?.cursor ?? 0)
  return {
    result:
      mode === "malformed"
        ? { data: null }
        : {
            data: eligible.slice(offset, offset + 1),
            nextCursor: offset + 1 < eligible.length ? String(offset + 1) : null,
          },
  }
}

export function startLocalResumeFixture(mode: string, requests: string) {
  const url = new URL(process.argv[process.argv.indexOf("--listen") + 1] ?? "")
  Bun.serve({
    hostname: url.hostname,
    port: Number(url.port),
    fetch(request, server) {
      if (new URL(request.url).pathname === "/readyz") return new Response("ready")
      if (server.upgrade(request)) return
      return new Response("Upgrade required", { status: 426 })
    },
    websocket: {
      message(socket, frame) {
        const request = JSON.parse(String(frame)) as Request
        appendFileSync(requests, `${JSON.stringify(request)}\n`)
        if (request.id === undefined) return
        if (request.method === mode) {
          socket.send(
            JSON.stringify({
              id: request.id,
              error: { code: -32603, message: "Synthetic provider failure" },
            }),
          )
          return
        }
        if (request.method === "thread/list") {
          const response = listResponse(mode, request)
          if (response) socket.send(JSON.stringify({ id: request.id, ...response }))
          return
        }
        const result = request.method === "thread/turns/list" ? { data: [] } : {}
        socket.send(JSON.stringify({ id: request.id, result }))
      },
    },
  })
}
