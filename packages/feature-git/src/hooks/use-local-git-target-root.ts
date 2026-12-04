import { useEffect, useState, useSyncExternalStore } from "react"
import { GIT_LAUNCH_DIRECTORY, resolveGitProjectContext } from "../services/git"
import { selectedLocalGitRoot, subscribeLocalGitRoot } from "../services/local-target-selection"

export function useLocalGitTargetRoot() {
  const selected = useSyncExternalStore(subscribeLocalGitRoot, selectedLocalGitRoot)
  const [launchRoot, setLaunchRoot] = useState(GIT_LAUNCH_DIRECTORY)

  useEffect(() => {
    let cancelled = false
    void resolveGitProjectContext().then((launch) => {
      if (!cancelled) setLaunchRoot(launch.root)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return selected ?? launchRoot
}
