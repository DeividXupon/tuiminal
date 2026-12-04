import { readFileSync, realpathSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { atomicWriteFileSync, fileContentHash } from "@xupon/tuiminal-core/storage/atomic-file"
import { parse, stringify } from "yaml"
import { configObject } from "../model/remote-config"

const configRoot = process.env.XDG_CONFIG_HOME?.trim() || join(homedir(), ".config")

export function createRemoteConfigFile<Config>(
  name: string,
  defaults: Config,
  normalize: (value: unknown) => Config,
) {
  const defaultPath = join(configRoot, "tuiminal", name)
  const read = (path: string) => {
    try {
      const source = readFileSync(path, "utf8")
      const data = configObject(parse(source))
      if (data?.version !== 1) throw new Error("Unsupported Git configuration version")
      return {
        config: normalize(data),
        expectedHash: fileContentHash(source),
        legacy: Object.hasOwn(data, "profiles"),
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
      return { config: structuredClone(defaults), expectedHash: null, legacy: false }
    }
  }
  const write = (path: string, config: Config, current: ReturnType<typeof read>) => {
    const normalized = normalize(config)
    atomicWriteFileSync(path, stringify(normalized), {
      expectedHash: current.expectedHash,
      backup: current.legacy,
    })
    return normalized
  }
  return {
    path: defaultPath,
    load(path = defaultPath): { config: Config; error: string | null } {
      try {
        return { config: read(path).config, error: null }
      } catch (error) {
        const detail = error instanceof Error ? error.message : "unknown YAML error"
        return { config: structuredClone(defaults), error: `Could not read ${path}: ${detail}` }
      }
    },
    save(config: Config, path = defaultPath) {
      return write(path, config, read(path))
    },
    update(change: (config: Config) => void, path = defaultPath) {
      const current = read(path)
      change(current.config)
      return write(path, current.config, current)
    },
  }
}

export function rememberClonePath(
  repoPaths: Record<string, string[]>,
  host: string,
  repository: string,
  clonePath: string,
) {
  let canonicalPath: string
  try {
    canonicalPath = realpathSync(clonePath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    canonicalPath = resolve(clonePath)
  }
  const key = `${host.toLowerCase()}/${repository}`
  repoPaths[key] = [...new Set([...(repoPaths[key] ?? []), canonicalPath])]
}
