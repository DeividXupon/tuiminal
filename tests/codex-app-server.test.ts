import { expect, test } from "bun:test"
import { createHash } from "node:crypto"
import {
  codexAppServerUserMessage,
  codexAppServerUserMessageHistory,
  codexResumeLastResponse,
  codexResumeThreads,
  startCodexAppServerRelay,
} from "../packages/feature-terminal/src/services/codex-app-server"
import {
  CodexProxyFrameDecoder,
  CodexProxyWebSocket,
  codexProxyClientFrame,
} from "../packages/feature-terminal/src/services/codex-proxy-websocket"
import {
  type CodexAppServerEvents,
  createCodexRelay,
  inspectClientFrame,
  inspectUpstreamFrame,
} from "../packages/feature-terminal/src/services/codex-relay-observer"
import { resumeListFrame } from "../packages/feature-terminal/src/services/codex-resume"

type MockSocket = { send: (data: string) => unknown }

test("resume lists CLI, VS Code, and integrated app-server threads across model providers", () => {
  expect(JSON.parse(resumeListFrame("resume-list"))).toMatchObject({
    method: "thread/list",
    params: { sourceKinds: ["cli", "vscode", "appServer"], modelProviders: [] },
  })
})

test("remote proxy uses masked WebSocket frames instead of JSONL", () => {
  const message = JSON.stringify({ id: 1, method: "initialize", padding: "x".repeat(256) })
  const frame = codexProxyClientFrame(message, 1, new Uint8Array([1, 2, 3, 4]))
  expect(frame[0]).toBe(0x81)
  expect((frame[1] ?? 0) & 0x80).toBe(0x80)
  expect(new TextDecoder().decode(frame)).not.toContain(`${message}\n`)

  const decoder = new CodexProxyFrameDecoder()
  expect(decoder.push(frame.subarray(0, 3))).toEqual([])
  const decoded = decoder.push(frame.subarray(3))
  expect(decoded).toHaveLength(1)
  expect(decoded[0]?.opcode).toBe(1)
  expect(new TextDecoder().decode(decoded[0]?.payload)).toBe(message)
})

function serverFrameHeader(length: number) {
  const header = new Uint8Array(10)
  header[0] = 0x81
  header[1] = 127
  new DataView(header.buffer).setBigUint64(2, BigInt(length))
  return header
}

test("remote proxy accepts Codex responses above 16 MiB split into small chunks", () => {
  // Codex 0.163 sends plugin/list as one unfragmented frame of about 16.2 MiB.
  const payload = new Uint8Array(17 * 1024 * 1024).fill(0x61)
  const decoder = new CodexProxyFrameDecoder()
  expect(decoder.push(serverFrameHeader(payload.byteLength))).toEqual([])
  const chunk = 64 * 1024
  for (let offset = 0; offset + chunk < payload.byteLength; offset += chunk)
    expect(decoder.push(payload.subarray(offset, offset + chunk))).toEqual([])
  const tail = Uint8Array.of(0x81, 2, 0x7b, 0x7d)
  const lastOffset = payload.byteLength - (payload.byteLength % chunk || chunk)
  const last = new Uint8Array(payload.byteLength - lastOffset + tail.byteLength)
  last.set(payload.subarray(lastOffset))
  last.set(tail, payload.byteLength - lastOffset)
  const frames = decoder.push(last)
  expect(frames.map((frame) => frame.payload.byteLength)).toEqual([payload.byteLength, 2])
  expect(frames[0]?.payload.every((byte) => byte === 0x61)).toBe(true)
  expect(new TextDecoder().decode(frames[1]?.payload)).toBe("{}")
})

test("remote proxy rejects Codex frames above the bounded message limit", () => {
  const decoder = new CodexProxyFrameDecoder()
  expect(() => decoder.push(serverFrameHeader(64 * 1024 * 1024 + 1))).toThrow(
    "A resposta remota do Codex excedeu o limite permitido.",
  )
})

test("remote proxy performs HTTP Upgrade before exchanging Codex messages", async () => {
  let output!: ReadableStreamDefaultController<Uint8Array>
  const requests: Record<string, unknown>[] = []
  const decoder = new CodexProxyFrameDecoder()
  const stdout = new ReadableStream<Uint8Array>({
    start(controller) {
      output = controller
    },
  })
  const process = {
    stdout,
    stdin: {
      write(value: string | Uint8Array) {
        if (typeof value === "string") {
          const key = value.match(/^Sec-WebSocket-Key:\s*(.+)$/imu)?.[1]?.trim()
          if (!key) throw new Error("Missing test WebSocket key")
          const accept = createHash("sha1")
            .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
            .digest("base64")
          output.enqueue(
            new TextEncoder().encode(
              `HTTP/1.1 101 Switching Protocols\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
            ),
          )
          return value.length
        }
        for (const frame of decoder.push(value)) {
          const request = JSON.parse(new TextDecoder().decode(frame.payload))
          requests.push(request)
          const response = new TextEncoder().encode(
            JSON.stringify({ id: request.id, result: { userAgent: "codex_cli_rs/0.159.2" } }),
          )
          output.enqueue(Uint8Array.of(0x81, response.byteLength, ...response))
        }
        return value.byteLength
      },
      end() {},
    },
  }
  const signal = new AbortController().signal
  const transport = await CodexProxyWebSocket.connect(process, signal)
  await transport.send(JSON.stringify({ id: "initialize-1", method: "initialize" }))
  expect(JSON.parse(await transport.nextMessage(signal))).toMatchObject({
    id: "initialize-1",
    result: { userAgent: "codex_cli_rs/0.159.2" },
  })
  expect(requests).toEqual([{ id: "initialize-1", method: "initialize" }])
  transport.stop()
})

function replyToResumeListRequest(
  socket: MockSocket,
  message: Record<string, unknown>,
  requests?: Record<string, unknown>[],
) {
  if (
    typeof message.id !== "string" ||
    !message.id.startsWith("tuiminal-resume-list:") ||
    message.method !== "thread/list"
  )
    return false
  requests?.push(message)
  socket.send(JSON.stringify({ id: message.id, result: { data: [], nextCursor: null } }))
  return true
}

function replyToInternalHistoryRequest(
  socket: MockSocket,
  message: Record<string, unknown>,
  requests: Record<string, unknown>[],
) {
  if (
    typeof message.id !== "string" ||
    !message.id.startsWith("tuiminal-history:") ||
    message.method !== "thread/turns/list"
  )
    return false
  requests.push(message)
  const params = message.params as Record<string, unknown>
  const oldestPage = params.cursor === "older-1"
  socket.send(
    JSON.stringify({
      id: message.id,
      result: {
        data: [
          {
            id: oldestPage ? "turn-fetched-oldest" : "turn-fetched-page",
            startedAt: oldestPage ? 1_400_000_000 : 1_500_000_000,
            items: [
              {
                type: "userMessage",
                id: oldestPage ? "message-fetched-oldest" : "message-fetched-page",
                clientId: null,
                content: [
                  {
                    type: "text",
                    text: oldestPage ? "Fetched oldest task" : "Fetched page task",
                  },
                ],
              },
            ],
          },
        ],
        nextCursor: oldestPage ? null : "older-1",
      },
    }),
  )
  return true
}

function sendInitializedEvents(socket: MockSocket) {
  socket.send(
    JSON.stringify({
      method: "thread/name/updated",
      params: { threadId: "thread-1", threadName: "Fix login" },
    }),
  )
  socket.send(JSON.stringify({ method: "turn/started", params: { threadId: "thread-1" } }))
  socket.send(
    JSON.stringify({
      method: "item/started",
      params: { threadId: "thread-1", item: { type: "commandExecution" } },
    }),
  )
  socket.send(
    JSON.stringify({
      id: 42,
      method: "item/commandExecution/requestApproval",
      params: { threadId: "thread-1" },
    }),
  )
}

test("extracts only public user text from supported Codex requests", () => {
  expect(
    codexAppServerUserMessage({
      method: "turn/start",
      params: {
        input: [
          { type: "text", text: "Fix login" },
          { type: "localImage", path: "/tmp/reference.png" },
          { type: "text", text: "Keep the current layout" },
        ],
      },
    }),
  ).toBe("Fix login\nKeep the current layout")
  expect(codexAppServerUserMessage({ method: "turn/interrupt", params: {} })).toBeNull()
})

test("parses the local Codex /resume thread summaries", () => {
  expect(
    codexResumeThreads({
      result: {
        data: [
          {
            id: "thread-older",
            name: null,
            preview: "Older task",
            cwd: "/workspace/older",
            gitInfo: { sha: "abc123", branch: "release/older", originUrl: null },
            updatedAt: 10,
            recencyAt: 11,
            status: { type: "notLoaded" },
          },
          {
            id: "thread-newer",
            name: "Review auth",
            preview: "Fix login\nwithout changing layout",
            cwd: "/workspace/app",
            gitInfo: { sha: "def456", branch: "feature/auth", originUrl: null },
            updatedAt: 20,
            recencyAt: 22,
            status: { type: "active", activeFlags: ["waitingOnApproval"] },
          },
        ],
      },
    }),
  ).toEqual([
    {
      id: "thread-newer",
      title: "Review auth",
      preview: "Fix login without changing layout",
      lastResponse: "",
      cwd: "/workspace/app",
      projectName: "app",
      gitBranch: "feature/auth",
      updatedAt: 22_000,
      state: "blocked",
    },
    {
      id: "thread-older",
      title: "Older task",
      preview: "Older task",
      lastResponse: "",
      cwd: "/workspace/older",
      projectName: "older",
      gitBranch: "release/older",
      updatedAt: 11_000,
      state: "idle",
    },
  ])
})

test("extracts the latest public agent response for the /resume picker", () => {
  expect(
    codexResumeLastResponse({
      result: {
        data: [
          {
            id: "turn-newest",
            items: [
              { type: "agentMessage", phase: "commentary", text: "Working on it" },
              { type: "agentMessage", phase: "final_answer", text: "Login fixed\nwith tests" },
              { type: "reasoning", content: ["Private reasoning"] },
            ],
          },
          {
            id: "turn-older",
            items: [{ type: "agentMessage", text: "Older response" }],
          },
        ],
      },
    }),
  ).toBe("Login fixed with tests")
})

test("rehydrates a resumed thread that is waiting for approval as blocked", () => {
  const hydrated: Record<string, unknown>[] = []
  const relay = createCodexRelay()
  relay.sendUpstream = () => undefined
  const events: CodexAppServerEvents = {
    onActivity() {},
    onState() {},
    onTitle() {},
    onUserMessage() {},
    onUserMessageHistory() {},
    onHydrated: (thread) => hydrated.push(thread),
    onError() {},
  }
  inspectClientFrame(
    JSON.stringify({ id: 7, method: "thread/resume", params: { threadId: "thread-blocked" } }),
    relay,
    events,
    1,
  )
  inspectUpstreamFrame(
    JSON.stringify({
      id: 7,
      result: {
        thread: {
          id: "thread-blocked",
          status: { type: "active", activeFlags: ["waitingOnApproval"] },
          turns: [{ id: "turn-active", status: "inProgress", startedAt: 10, items: [] }],
        },
        initialTurnsPage: null,
      },
    }),
    relay,
    events,
    1,
  )
  expect(hydrated).toEqual([
    {
      threadId: "thread-blocked",
      state: "blocked",
      latestTurnStatus: "inProgress",
      waitingOnApproval: true,
    },
  ])
})

test("extracts previous user messages from public thread history", () => {
  const [message] = codexAppServerUserMessageHistory({
    thread: {
      turns: [
        {
          id: "turn-1",
          startedAt: 1_700_000_000,
          status: "completed",
          items: [
            {
              type: "userMessage",
              id: "message-1",
              clientId: "client-1",
              content: [
                { type: "text", text: "Previous question" },
                { type: "localImage", path: "/tmp/reference.png" },
                { type: "localAudio", path: "/tmp/note.wav" },
                { type: "skill", name: "review", path: "/tmp/review/SKILL.md" },
              ],
            },
            {
              type: "agentMessage",
              id: "message-2",
              phase: "final_answer",
              text: "Public answer",
            },
            {
              type: "reasoning",
              id: "message-3",
              summary: ["Public reasoning summary"],
              content: ["Private reasoning"],
            },
            { type: "plan", id: "message-4", text: "Update the panel" },
            {
              type: "fileChange",
              id: "message-5",
              status: "completed",
              changes: [
                {
                  path: "src/panel.tsx",
                  kind: "update",
                  diff: "--- a/src/panel.tsx\n+++ b/src/panel.tsx\n-old\n+new",
                },
              ],
            },
          ],
        },
      ],
    },
  })
  expect(message).toMatchObject({
    id: "client:client-1",
    turnId: "turn-1",
    text: "Previous question",
    sentAt: 1_700_000_000_000,
    durationMs: null,
    status: "completed",
    hasImage: true,
    hasAudio: true,
    hasSkill: true,
    model: null,
    effort: null,
    serviceTier: null,
    finalResponse: "Public answer",
    commentary: [],
    reasoningSummaries: ["Public reasoning summary"],
    plans: ["Update the panel"],
    turnDiff: "--- a/src/panel.tsx\n+++ b/src/panel.tsx\n-old\n+new",
  })
  expect(message?.changes).toEqual([
    {
      id: "message-5:0",
      path: "src/panel.tsx",
      kind: "update",
      diff: "--- a/src/panel.tsx\n+++ b/src/panel.tsx\n-old\n+new",
    },
  ])
  expect(JSON.stringify(message)).not.toContain("Private reasoning")
})

test("Codex TUI frames and approvals pass through while public activity is observed", async () => {
  const requests: Record<string, unknown>[] = []
  const internalHistoryRequests: Record<string, unknown>[] = []
  const internalResumeRequests: Record<string, unknown>[] = []
  const responses: Record<string, unknown>[] = []
  const states: string[] = []
  const activities: string[] = []
  const titles: string[] = []
  const userMessages: string[] = []
  const userMessageIds: string[] = []
  const userMessageConfigurations: Array<Record<string, unknown>> = []
  const historicalMessages: string[][] = []
  const historicalMessageIds: string[][] = []
  const historicalMessageDetails: Array<Record<string, unknown>> = []
  const historicalReplacements: boolean[] = []
  const hydrated: Record<string, unknown>[] = []
  const errors: string[] = []
  let upstreamClosed = false
  const appServer = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request, server) {
      if (server.upgrade(request)) return
      return new Response("upgrade required", { status: 426 })
    },
    websocket: {
      message(socket, data) {
        const message = JSON.parse(String(data)) as Record<string, unknown>
        if (replyToResumeListRequest(socket, message, internalResumeRequests)) return
        if (replyToInternalHistoryRequest(socket, message, internalHistoryRequests)) return
        requests.push(message)
        if (message.method === "initialize") {
          socket.send(JSON.stringify({ id: message.id, result: { userAgent: "codex" } }))
        } else if (message.method === "initialized") {
          sendInitializedEvents(socket)
        } else if (message.method === "thread/resume") {
          socket.send(
            JSON.stringify({
              id: message.id,
              result: {
                thread: {
                  id: "thread-1",
                  name: "Existing login task",
                  status: { type: "notLoaded" },
                  turns: [
                    {
                      id: "turn-old",
                      startedAt: 1_700_000_000,
                      completedAt: 1_700_000_010,
                      status: "completed",
                      items: [
                        {
                          type: "userMessage",
                          id: "message-old",
                          clientId: null,
                          content: [{ type: "text", text: "Earlier task" }],
                        },
                      ],
                    },
                  ],
                },
                model: "gpt-6-sol",
                reasoningEffort: "medium",
                serviceTier: "fast",
                initialTurnsPage: null,
              },
            }),
          )
        } else if (message.method === "thread/turns/list") {
          socket.send(
            JSON.stringify({
              id: message.id,
              result: {
                data: [
                  {
                    id: "turn-oldest",
                    startedAt: 1_600_000_000,
                    items: [
                      {
                        type: "userMessage",
                        id: "message-oldest",
                        clientId: null,
                        content: [{ type: "text", text: "Oldest task" }],
                      },
                    ],
                  },
                ],
              },
            }),
          )
        } else if (message.method === "turn/start") {
          socket.send(
            JSON.stringify({
              id: message.id,
              result: {
                turn: {
                  id: "turn-current",
                  startedAt: 1_800_000_000,
                  status: "inProgress",
                  items: [],
                },
              },
            }),
          )
          socket.send(
            JSON.stringify({
              method: "item/completed",
              params: {
                threadId: "thread-1",
                turnId: "turn-current",
                completedAtMs: 1_800_001_000_000,
                item: {
                  id: "answer-current",
                  type: "agentMessage",
                  phase: "final_answer",
                  text: "Login fixed",
                },
              },
            }),
          )
          socket.send(
            JSON.stringify({
              method: "item/completed",
              params: {
                threadId: "thread-1",
                turnId: "turn-current",
                completedAtMs: 1_800_001_000_000,
                item: {
                  id: "reasoning-current",
                  type: "reasoning",
                  summary: ["Checked the public login flow"],
                  content: ["Private live reasoning"],
                },
              },
            }),
          )
          socket.send(
            JSON.stringify({
              method: "turn/diff/updated",
              params: {
                threadId: "thread-1",
                turnId: "turn-current",
                diff: "--- a/src/login.ts\n+++ b/src/login.ts\n-old\n+new",
              },
            }),
          )
        } else if (message.id === 42) {
          socket.send(
            JSON.stringify({
              method: "turn/completed",
              params: {
                threadId: "thread-1",
                turn: {
                  id: "turn-current",
                  startedAt: 1_800_000_000,
                  completedAt: 1_800_001_080,
                  status: "completed",
                  items: [],
                },
              },
            }),
          )
        }
      },
      close() {
        upstreamClosed = true
      },
    },
  })
  const relay = startCodexAppServerRelay(`ws://127.0.0.1:${appServer.port}`, {
    onActivity: (activity) => activities.push(activity),
    onState: (state) => states.push(state),
    onTitle: (title) => titles.push(title),
    onUserMessage: (message) => {
      userMessages.push(message.text)
      userMessageIds.push(message.id)
      userMessageConfigurations.push({
        status: message.status,
        hasImage: message.hasImage,
        hasAudio: message.hasAudio,
        hasSkill: message.hasSkill,
        model: message.model,
        effort: message.effort,
        serviceTier: message.serviceTier,
      })
    },
    onUserMessageHistory: (messages, replace) => {
      historicalMessages.push(messages.map((message) => message.text))
      historicalMessageIds.push(messages.map((message) => message.id))
      historicalMessageDetails.push(...messages)
      historicalReplacements.push(replace)
    },
    onHydrated: (thread) => hydrated.push(thread),
    onError: (message) => errors.push(message),
  })
  const client = new WebSocket(relay.url)
  client.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as Record<string, unknown>
    responses.push(message)
    if (message.id === 42) client.send(JSON.stringify({ id: 42, result: { decision: "accept" } }))
  })
  try {
    await new Promise<void>((resolve) =>
      client.addEventListener("open", () => resolve(), { once: true }),
    )
    client.send(
      JSON.stringify({
        id: 1,
        method: "initialize",
        params: { clientInfo: { name: "codex" } },
      }),
    )
    client.send(JSON.stringify({ method: "initialized", params: {} }))
    client.send(
      JSON.stringify({
        id: 2,
        method: "thread/resume",
        params: { threadId: "thread-1" },
      }),
    )
    client.send(
      JSON.stringify({
        id: 3,
        method: "thread/turns/list",
        params: { threadId: "thread-1", itemsView: "full" },
      }),
    )
    client.send(
      JSON.stringify({
        id: 4,
        method: "turn/start",
        params: {
          threadId: "thread-1",
          input: [
            { type: "text", text: "Fix login" },
            { type: "localImage", path: "/tmp/reference.png" },
            { type: "localAudio", path: "/tmp/note.wav" },
            { type: "skill", name: "review", path: "/tmp/review/SKILL.md" },
          ],
          model: "gpt-6-sol",
          effort: "medium",
          serviceTierForTurn: "fast",
        },
      }),
    )
    for (
      let i = 0;
      i < 80 &&
      (states.at(-1) !== "done" ||
        internalResumeRequests.length === 0 ||
        internalHistoryRequests.length !== 2 ||
        !historicalMessages.some((messages) => messages.includes("Fetched oldest task")) ||
        !historicalMessageDetails.some(
          (message) =>
            message.id === "request:number:4" &&
            message.finalResponse === "Login fixed" &&
            message.status === "completed" &&
            message.durationMs === 1_080_000 &&
            typeof message.turnDiff === "string" &&
            message.turnDiff.includes("+new") &&
            Array.isArray(message.reasoningSummaries) &&
            message.reasoningSummaries.includes("Checked the public login flow"),
        ));
      i += 1
    )
      await Bun.sleep(5)
    expect(requests.map((message) => message.method)).toEqual([
      "initialize",
      "initialized",
      "thread/resume",
      "thread/turns/list",
      "turn/start",
      undefined,
    ])
    expect(requests[5]).toEqual({ id: 42, result: { decision: "accept" } })
    expect(responses.some((message) => message.id === 1)).toBe(true)
    expect(responses.some((message) => message.id === 42)).toBe(true)
    expect(
      responses.some(
        (message) => typeof message.id === "string" && message.id.startsWith("tuiminal-history:"),
      ),
    ).toBe(false)
    expect(
      responses.some(
        (message) =>
          typeof message.id === "string" && message.id.startsWith("tuiminal-resume-list:"),
      ),
    ).toBe(false)
    expect(internalResumeRequests[0]).toMatchObject({
      method: "thread/list",
      params: {
        cursor: null,
        limit: 12,
        sortKey: "recency_at",
        sortDirection: "desc",
        modelProviders: [],
        sourceKinds: ["cli", "vscode", "appServer"],
      },
    })
    expect(internalResumeRequests[0]?.params).not.toHaveProperty("cwd")
    expect(
      internalHistoryRequests.map((message) => ({
        method: message.method,
        params: message.params,
      })),
    ).toEqual([
      {
        method: "thread/turns/list",
        params: {
          threadId: "thread-1",
          cursor: null,
          limit: 100,
          sortDirection: "desc",
          itemsView: "full",
        },
      },
      {
        method: "thread/turns/list",
        params: {
          threadId: "thread-1",
          cursor: "older-1",
          limit: 100,
          sortDirection: "desc",
          itemsView: "full",
        },
      },
    ])
    expect(titles).toEqual(["Fix login", "Existing login task"])
    expect(userMessages).toEqual(["Fix login"])
    expect(userMessageIds).toEqual(["request:number:4"])
    expect(userMessageConfigurations).toEqual([
      {
        status: "inProgress",
        hasImage: true,
        hasAudio: true,
        hasSkill: true,
        model: "gpt-6-sol",
        effort: "medium",
        serviceTier: "fast",
      },
    ])
    expect(historicalMessages.flat()).toEqual(
      expect.arrayContaining([
        "Earlier task",
        "Oldest task",
        "Fetched page task",
        "Fetched oldest task",
        "Fix login",
      ]),
    )
    expect(historicalMessageIds.flat()).toContain("request:number:4")
    const currentMessage = historicalMessageDetails
      .filter((message) => message.id === "request:number:4")
      .at(-1)
    expect(currentMessage).toMatchObject({
      status: "completed",
      hasImage: true,
      hasAudio: true,
      hasSkill: true,
      model: "gpt-6-sol",
      effort: "medium",
      serviceTier: "fast",
      durationMs: 1_080_000,
      finalResponse: "Login fixed",
      reasoningSummaries: ["Checked the public login flow"],
      turnDiff: "--- a/src/login.ts\n+++ b/src/login.ts\n-old\n+new",
    })
    expect(JSON.stringify(currentMessage)).not.toContain("Private live reasoning")
    expect(
      historicalMessageDetails.find((message) => message.text === "Earlier task"),
    ).toMatchObject({
      model: "gpt-6-sol",
      effort: "medium",
      serviceTier: "fast",
    })
    expect(historicalReplacements.filter(Boolean)).toHaveLength(1)
    expect(hydrated).toEqual([
      {
        threadId: "thread-1",
        state: "done",
        latestTurnStatus: "completed",
        waitingOnApproval: false,
      },
    ])
    expect(activities).toContain("running")
    expect(states).toContain("blocked")
    expect(states.at(-1)).toBe("done")
    expect(errors).toEqual([])
  } finally {
    client.close()
    relay.stop()
    for (let i = 0; i < 20 && !upstreamClosed; i += 1) await Bun.sleep(5)
    appServer.stop(true)
  }
  expect(upstreamClosed).toBe(true)
})
