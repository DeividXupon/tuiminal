import {
  configObject,
  DEFAULT_REMOTE_PREVIEW,
  parseRemoteConfigBase,
  type RemotePreviewSettings,
  type RemoteRepositoryScope,
  resolveRemoteRepositoryScope,
} from "../remote-config"
import { validateIssueRepositoryName } from "./query"
import type { IssueColumn, IssueSection, IssueSort } from "./types"

export const ISSUE_COLUMNS: readonly IssueColumn[] = [
  "updated",
  "state",
  "repository",
  "title",
  "author",
  "assignees",
  "comments",
  "reactions",
  "labels",
]

export const ISSUE_SORTS: readonly IssueSort[] = [
  "updated-desc",
  "updated-asc",
  "number-desc",
  "number-asc",
]

export type IssueProfile = RemoteRepositoryScope & {
  sections: IssueSection[]
}

export type IssueConfig = {
  version: 1
  defaults: {
    host: string
    pageSize: number
    refreshSeconds: number
    preview: RemotePreviewSettings
  }
  scope: RemoteRepositoryScope | null
  sections: IssueSection[]
  repoPaths: Record<string, string[]>
}

export const DEFAULT_ISSUE_SECTIONS: readonly IssueSection[] = [
  { id: "mine", title: "My Issues", query: "is:open author:@me" },
  { id: "all", title: "All", query: "archived:false" },
  { id: "open", title: "Open", query: "is:open" },
  { id: "closed", title: "Closed", query: "is:closed" },
]

const PREVIOUS_DEFAULT_ISSUE_SECTION_SETS: readonly (readonly IssueSection[])[] = [
  [{ id: "mine", title: "My Issues", query: "is:open author:@me" }],
  [
    { id: "created", title: "Criadas por mim", query: "is:open author:@me" },
    { id: "assigned", title: "Atribuídas a mim", query: "is:open assignee:@me" },
    { id: "involved", title: "Estou envolvido", query: "is:open involves:@me" },
    { id: "mentioned", title: "Mencionaram-me", query: "is:open mentions:@me" },
  ],
]

export const DEFAULT_ISSUE_CONFIG: IssueConfig = {
  version: 1,
  defaults: {
    host: "github.com",
    pageSize: 20,
    refreshSeconds: 300,
    preview: { ...DEFAULT_REMOTE_PREVIEW },
  },
  scope: null,
  sections: DEFAULT_ISSUE_SECTIONS.map((section) => ({ ...section })),
  repoPaths: {},
}

export function parseIssueConfig(value: unknown): IssueConfig {
  const root = configObject(value)
  if (root?.version !== 1) return structuredClone(DEFAULT_ISSUE_CONFIG)
  const base = parseRemoteConfigBase(root, {
    defaultSections: DEFAULT_ISSUE_SECTIONS,
    defaultPreview: DEFAULT_ISSUE_CONFIG.defaults.preview,
    previousDefaultSets: PREVIOUS_DEFAULT_ISSUE_SECTION_SETS,
    columns: ISSUE_COLUMNS,
    sorts: ISSUE_SORTS,
    validRepository: validateIssueRepositoryName,
  })
  return {
    version: 1,
    ...base,
  }
}

export function resolveIssueProfile(
  config: IssueConfig,
  origin?: { host: string; repository: string } | null,
): IssueProfile {
  return {
    ...resolveRemoteRepositoryScope(config.scope, config.defaults.host, origin),
    sections: config.sections,
  }
}
