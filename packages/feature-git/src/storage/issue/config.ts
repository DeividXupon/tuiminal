import { DEFAULT_ISSUE_CONFIG, parseIssueConfig } from "../../model/issue/config"
import { validateIssueRepositoryName } from "../../model/issue/query"
import { createRemoteConfigFile, rememberClonePath } from "../remote-config-file"

export const {
  path: ISSUE_CONFIG_PATH,
  load: loadIssueConfig,
  save: saveIssueConfig,
  update: updateIssueConfig,
} = createRemoteConfigFile("git-issues.yaml", DEFAULT_ISSUE_CONFIG, parseIssueConfig)

export function addIssueClonePath({
  host,
  repository,
  clonePath,
  path = ISSUE_CONFIG_PATH,
}: {
  host: string
  repository: string
  clonePath: string
  path?: string
}) {
  if (!validateIssueRepositoryName(repository)) throw new Error("Use o formato owner/repo")
  return updateIssueConfig(
    (config) => rememberClonePath(config.repoPaths, host, repository, clonePath),
    path,
  )
}
