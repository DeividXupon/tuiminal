import type { ShortcutActionDefinition } from "./action-types"
import { displayShortcut, normalizeShortcut } from "./key-combination"

function hintTokens(content: string) {
  // A slash is both a physical key and the separator in compound hints.
  if (/^(?:(?:Ctrl|Alt|Shift|Super)\+)*\/$/i.test(content)) return [content]
  const parts = /^[↑↓←→]{2,}$/.test(content) ? [...content] : content.split("/")
  const inherited = parts[0]?.match(/^((?:(?:Ctrl|Alt|Shift|Super)\+)+)/i)?.[1] ?? ""
  return parts.map((part, index) =>
    index > 0 && inherited && !part.includes("+") ? `${inherited}${part}` : part,
  )
}

function remappedHint(
  definitions: Record<string, ShortcutActionDefinition>,
  bindings: Record<string, string[]>,
  part: string,
  spellings: Map<string, string>,
) {
  const directional = /^([a-z])([←→])$/i.exec(part)
  let canonical: string
  try {
    canonical = normalizeShortcut(directional?.[1] ?? part)
  } catch {
    return { changed: false, labels: [part] }
  }
  const match = Object.entries(definitions).find(
    ([, definition]) =>
      definition.defaultKeys.some((key) => normalizeShortcut(key) === canonical) ||
      definition.hintDefaultKeys?.some((key) => normalizeShortcut(key) === canonical) ||
      normalizeShortcut(definition.dispatchKey) === canonical,
  )
  if (!match) return { changed: false, labels: [part] }
  const [action, definition] = match
  const defaults = (definition.hintDefaultKeys ?? definition.defaultKeys).map(normalizeShortcut)
  const keys = bindings[action] ?? defaults
  const changed =
    keys.length !== defaults.length || keys.some((key, index) => key !== defaults[index])
  return {
    changed,
    labels: changed
      ? keys.map((key) => spellings.get(key) ?? `${displayShortcut(key)}${directional?.[2] ?? ""}`)
      : [part],
  }
}

export function formatConfiguredHints(
  definitions: Record<string, ShortcutActionDefinition>,
  bindings: Record<string, string[]>,
  text: string,
) {
  return text.replace(/\[(\[|\]|[^\[\]\r\n]+)\]/g, (original, content: string) => {
    const parts = hintTokens(content)
    const spellings = new Map<string, string>()
    for (const part of parts) {
      try {
        spellings.set(normalizeShortcut(/^([a-z])[←→]$/i.exec(part)?.[1] ?? part), part)
      } catch {
        // Unknown prose is retained as-is, never interpreted as a physical binding.
      }
    }
    const mapped = parts.map((part) => remappedHint(definitions, bindings, part, spellings))
    if (!mapped.some(({ changed }) => changed)) return original
    const labels = [...new Set(mapped.flatMap(({ labels }) => labels))]
    return labels.length ? `[${labels.join("/")}]` : ""
  })
}
