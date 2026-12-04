import { expect, test } from "bun:test"
import { startCodexAppServerRelay } from "../packages/feature-terminal/src/services/codex-app-server"
import { startRemoteClaudeBackgroundObserver } from "../packages/feature-terminal/src/services/claude-background"
import { OpenCodeObserver } from "../packages/feature-terminal/src/services/opencode-observer"

const events = {
  onState() {},
  onActivity() {},
  onTitle() {},
  onUserMessage() {},
  onUserMessageHistory() {},
  onError() {},
}

async function until(predicate: () => boolean) {
  const deadline = performance.now() + 2_000
  while (!predicate()) {
    if (performance.now() > deadline) throw new Error("Transport fixture did not settle")
    await Bun.sleep(5)
  }
}

test("the Codex relay reports a real upstream outage, but not owned shutdown", async () => {
  let closeUpstream = () => {}
  const states: boolean[] = []
  const upstream = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request, server) {
      if (server.upgrade(request)) return
      return new Response(null, { status: 400 })
    },
    websocket: {
      open(socket) {
        closeUpstream = () => socket.close()
      },
      message() {},
    },
  })
  const relay = startCodexAppServerRelay(`ws://127.0.0.1:${upstream.port}`, {
    ...events,
    onConnectionState: (connected) => states.push(connected),
  })
  const client = new WebSocket(relay.url)
  try {
    await until(() => states.length === 1)
    closeUpstream()
    await until(() => states.length === 2)
    expect(states).toEqual([true, false])
    relay.stop()
    expect(states).toEqual([true, false])
  } finally {
    client.close()
    relay.stop()
    await upstream.stop(true)
  }
})

test("OpenCode reports unexpected SSE EOF and suppresses disconnect during owned shutdown", async () => {
  for (const shutdown of [false, true]) {
    const states: boolean[] = []
    let stream: ReadableStreamDefaultController<Uint8Array> | undefined
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        if (new URL(request.url).pathname === "/event")
          return new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                stream = controller
                controller.enqueue(new TextEncoder().encode(": connected\n\n"))
              },
            }),
            { headers: { "content-type": "text/event-stream" } },
          )
        return Response.json([])
      },
    })
    const controller = new AbortController()
    const observer = new OpenCodeObserver(server.url.toString(), "/fixture", undefined, {
      ...events,
      onConnectionState: (connected) => states.push(connected),
    })
    try {
      await observer.start(controller.signal)
      expect(states).toEqual([true])
      if (shutdown) observer.stop()
      else stream?.close()
      if (!shutdown) await until(() => states.length === 2)
      expect(states).toEqual(shutdown ? [true] : [true, false])
    } finally {
      observer.stop()
      controller.abort()
      await server.stop(true)
    }
  }
})

test("Claude's background observer reports a failed poll and its subsequent recovery", async () => {
  const states: boolean[] = []
  let connected = false
  const controller = new AbortController()
  const observer = startRemoteClaudeBackgroundObserver(
    {
      profile: { id: "reconnect-fixture", name: "Fixture", host: "fixture-alias" },
      workingDirectory: "/fixture",
    },
    "fixture-session",
    {
      ...events,
      onConnectionState: (state) => states.push(state),
    },
    controller.signal,
    {
      intervalMs: 10,
      async readSessions() {
        if (!connected) throw new Error("fixture: disconnected")
        return []
      },
    },
  )
  try {
    await until(() => states.includes(false))
    connected = true
    await until(() => states.includes(true))
    expect(states[0]).toBe(false)
    expect(states.at(-1)).toBe(true)
  } finally {
    controller.abort()
    await observer.stop()
  }
})
