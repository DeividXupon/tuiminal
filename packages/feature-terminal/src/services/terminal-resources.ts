type TerminalResource = { stop: () => Promise<void> }

const resources = new Set<TerminalResource>()
const sessions = new Set<TerminalResource>()
const launches = new Map<Promise<unknown>, (() => void) | undefined>()

export function registerTerminalResource(resource: TerminalResource) {
  resources.add(resource)
  return () => resources.delete(resource)
}

export function registerTerminalSessionResource(resource: TerminalResource) {
  const release = registerTerminalResource(resource)
  sessions.add(resource)
  return () => {
    sessions.delete(resource)
    release()
  }
}

export function hasActiveTermAgentsProcesses() {
  return sessions.size > 0 || launches.size > 0
}

export function trackTerminalLaunch<T>(launch: Promise<T>, cancel?: () => void): Promise<T> {
  launches.set(launch, cancel)
  void launch.finally(() => launches.delete(launch)).catch(() => undefined)
  return launch
}

export async function stopAllTermAgentsProcesses() {
  // A detached session may be between creation and attaching its local client.
  // Keep it owned until the launch has either registered a handle or cleaned up.
  for (const cancel of launches.values()) cancel?.()
  await Promise.allSettled([...launches.keys()])
  const results = await Promise.allSettled([...resources].map((resource) => resource.stop()))
  const failures = results.flatMap((result) =>
    result.status === "rejected" ? [result.reason] : [],
  )
  if (failures.length) throw new AggregateError(failures, "Falha ao encerrar terminais próprios.")
}
