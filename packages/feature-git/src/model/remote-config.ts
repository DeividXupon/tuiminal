type RemoteSection<Column extends string, Sort extends string> = {
  id: string
  title: string
  query: string
  columns?: Column[]
  sort?: Sort
  limit?: number
}

export type RemoteRepositoryScope = {
  host: string
  repositories: string[]
}

type PreviewPosition = "normal" | "inverted"

export type RemotePreviewSettings = {
  open: boolean
  position: PreviewPosition
  mobilePosition: PreviewPosition
  widthRatio: number
  mobileHeightRatio: number
}

export const DEFAULT_REMOTE_PREVIEW: RemotePreviewSettings = {
  open: true,
  position: "normal",
  mobilePosition: "normal",
  widthRatio: 0.45,
  mobileHeightRatio: 0.5,
}

type RemoteConfigOptions<Column extends string, Sort extends string> = {
  defaultSections: readonly RemoteSection<Column, Sort>[]
  defaultPreview: RemotePreviewSettings
  previousDefaultSets: readonly (readonly RemoteSection<Column, Sort>[])[]
  columns: readonly Column[]
  sorts: readonly Sort[]
  validRepository: (repository: string) => boolean
}

export function configObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function boundedNumber(value: unknown, fallback: number, minimum: number, maximum: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, value))
    : fallback
}

function previewSettings(value: unknown, defaults: RemotePreviewSettings): RemotePreviewSettings {
  const preview = configObject(value)
  return {
    open: preview?.open !== false,
    position: preview?.position === "inverted" ? "inverted" : "normal",
    mobilePosition: preview?.mobilePosition === "inverted" ? "inverted" : "normal",
    widthRatio: boundedNumber(preview?.widthRatio, defaults.widthRatio, 0.25, 0.7),
    mobileHeightRatio: boundedNumber(
      preview?.mobileHeightRatio,
      defaults.mobileHeightRatio,
      0.3,
      0.7,
    ),
  }
}

function sectionOptions<Column extends string, Sort extends string>(
  section: Record<string, unknown>,
  options: RemoteConfigOptions<Column, Sort>,
) {
  const columns = Array.isArray(section.columns)
    ? section.columns.filter(
        (column): column is Column =>
          typeof column === "string" && options.columns.includes(column as Column),
      )
    : []
  const sort =
    typeof section.sort === "string" && options.sorts.includes(section.sort as Sort)
      ? (section.sort as Sort)
      : undefined
  const limit =
    typeof section.limit === "number" && Number.isFinite(section.limit)
      ? Math.floor(Math.min(100, Math.max(1, section.limit)))
      : undefined
  return {
    ...(columns.length ? { columns: [...new Set(columns)] } : {}),
    ...(sort ? { sort } : {}),
    ...(limit ? { limit } : {}),
  }
}

function sectionsValue<Column extends string, Sort extends string>(
  value: unknown,
  options: RemoteConfigOptions<Column, Sort>,
): RemoteSection<Column, Sort>[] {
  if (!Array.isArray(value)) return options.defaultSections.map((section) => ({ ...section }))
  const identifiers = new Set<string>()
  return value.flatMap((entry) => {
    const section = configObject(entry)
    const id = typeof section?.id === "string" ? section.id.trim() : ""
    const title = typeof section?.title === "string" ? section.title.trim() : ""
    const query = typeof section?.query === "string" ? section.query.trim() : ""
    if (!section || !id || !title || !query || identifiers.has(id)) return []
    identifiers.add(id)
    return [{ id, title, query, ...sectionOptions(section, options) }]
  })
}

function repositoryScopeValue<Column extends string, Sort extends string>(
  value: unknown,
  defaultHost: string,
  options: RemoteConfigOptions<Column, Sort>,
): RemoteRepositoryScope | null {
  const scope = configObject(value)
  if (!scope) return null
  const repositories = Array.isArray(scope.repositories)
    ? scope.repositories.filter(
        (repository): repository is string =>
          typeof repository === "string" && options.validRepository(repository),
      )
    : []
  return {
    host: typeof scope.host === "string" && scope.host.trim() ? scope.host.trim() : defaultHost,
    repositories: [...new Set(repositories)],
  }
}

function migrateRepositoryScopes<Column extends string, Sort extends string>(
  profiles: Record<string, unknown>[],
  defaultHost: string,
  options: RemoteConfigOptions<Column, Sort>,
): RemoteRepositoryScope | null {
  const scopes = profiles.map((profile) => repositoryScopeValue(profile, defaultHost, options))
  const first = scopes[0]
  if (!first) return null
  const sameHost = scopes.filter((scope) => scope?.host.toLowerCase() === first.host.toLowerCase())
  return {
    host: first.host,
    repositories: [...new Set(sameHost.flatMap((scope) => scope?.repositories ?? []))],
  }
}

function migrateSections<Column extends string, Sort extends string>(
  profiles: Record<string, unknown>[],
  options: RemoteConfigOptions<Column, Sort>,
) {
  const defaults = options.defaultSections.map((section) => ({ ...section }))
  const defaultSignatures = new Set(
    [defaults, ...options.previousDefaultSets].map((sections) => JSON.stringify(sections)),
  )
  const customSections = profiles
    .map((profile) => sectionsValue(profile.sections, options))
    .filter((sections) => sections.length && !defaultSignatures.has(JSON.stringify(sections)))
    .flat()
  if (!customSections.length) return defaults

  const signatures = new Set<string>()
  const reservedIds = new Set(customSections.map((section) => section.id))
  const nextSuffix = new Map<string, number>()
  return customSections.flatMap((section) => {
    const signature = JSON.stringify(section)
    if (signatures.has(signature)) return []
    signatures.add(signature)
    const id = section.id
    let suffix = nextSuffix.get(id) ?? 1
    if (suffix === 1) {
      nextSuffix.set(id, 2)
      return [section]
    }
    while (reservedIds.has(`${id}-${suffix}`)) suffix += 1
    nextSuffix.set(id, suffix + 1)
    return [{ ...section, id: `${id}-${suffix}` }]
  })
}

function repoPathsValue(value: unknown): Record<string, string[]> {
  const mappings = configObject(value) ?? {}
  return Object.fromEntries(
    Object.entries(mappings).flatMap(([repository, paths]) => {
      if (!repository.includes("/") || !Array.isArray(paths)) return []
      const validPaths = paths.filter(
        (path): path is string => typeof path === "string" && Boolean(path.trim()),
      )
      return validPaths.length ? [[repository, [...new Set(validPaths)]]] : []
    }),
  )
}

/** Shared PR/Issue persisted-value normalization; tool-specific defaults stay with the caller. */
export function parseRemoteConfigBase<Column extends string, Sort extends string>(
  root: Record<string, unknown>,
  options: RemoteConfigOptions<Column, Sort>,
) {
  const defaults = configObject(root.defaults) ?? {}
  const host =
    typeof defaults.host === "string" && defaults.host.trim() ? defaults.host.trim() : "github.com"
  const profiles = Object.entries(configObject(root.profiles) ?? {}).flatMap(([path, value]) => {
    const profile = configObject(value)
    return path.trim() && profile ? [profile] : []
  })
  const sections = Object.hasOwn(root, "sections")
    ? sectionsValue(root.sections, options)
    : migrateSections(profiles, options)
  return {
    defaults: {
      host,
      pageSize: Math.floor(boundedNumber(defaults.pageSize, 20, 1, 100)),
      refreshSeconds: Math.floor(boundedNumber(defaults.refreshSeconds, 300, 30, 3_600)),
      preview: previewSettings(defaults.preview, options.defaultPreview),
    },
    scope: Object.hasOwn(root, "scope")
      ? repositoryScopeValue(root.scope, host, options)
      : migrateRepositoryScopes(profiles, host, options),
    sections: sections.length
      ? sections
      : options.defaultSections.map((section) => ({ ...section })),
    repoPaths: repoPathsValue(root.repoPaths),
  }
}

export function resolveRemoteRepositoryScope(
  scope: RemoteRepositoryScope | null,
  defaultHost: string,
  origin?: { host: string; repository: string } | null,
): RemoteRepositoryScope {
  return (
    scope ?? {
      host: origin?.host ?? defaultHost,
      repositories: origin ? [origin.repository] : [],
    }
  )
}
