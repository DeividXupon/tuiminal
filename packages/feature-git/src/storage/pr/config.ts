import { DEFAULT_PULL_REQUEST_CONFIG, parsePullRequestConfig } from "../../model/pr/config"
import { validateRepositoryName } from "../../model/pr/query"
import { createRemoteConfigFile, rememberClonePath } from "../remote-config-file"

export const {
  path: PULL_REQUEST_CONFIG_PATH,
  load: loadPullRequestConfig,
  save: savePullRequestConfig,
  update: updatePullRequestConfig,
} = createRemoteConfigFile("git-pr.yaml", DEFAULT_PULL_REQUEST_CONFIG, parsePullRequestConfig)

export function addPullRequestClonePath({
  host,
  repository,
  clonePath,
  path = PULL_REQUEST_CONFIG_PATH,
}: {
  host: string
  repository: string
  clonePath: string
  path?: string
}) {
  if (!validateRepositoryName(repository)) throw new Error("Use o formato owner/repo")
  return updatePullRequestConfig(
    (config) => rememberClonePath(config.repoPaths, host, repository, clonePath),
    path,
  )
}
