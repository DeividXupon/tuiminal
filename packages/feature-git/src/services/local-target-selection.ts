let selectedRoot: string | null = null
const listeners = new Set<() => void>()

export function selectedLocalGitRoot() {
  return selectedRoot
}

export function setSelectedLocalGitRoot(root: string | null) {
  if (root === selectedRoot) return
  selectedRoot = root
  for (const listener of listeners) listener()
}

export function subscribeLocalGitRoot(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
