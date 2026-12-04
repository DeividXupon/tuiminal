import {
  formatShortcutHints,
  remapShortcutKey,
  shortcutLabel,
  shortcutMatches,
  type ShortcutKey,
} from "@xupon/tuiminal-core/keyboard/bindings"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"

const FILE_CONTEXT = "request-multipart-table"

/** Table commands see the physical event before the surrounding pane maps it. */
export function multipartTableKey<T extends ShortcutKey>(
  physical: T,
  request: T,
  active: boolean,
): T | null {
  if (!active) return request
  if (shortcutMatches("http", FILE_CONTEXT, "selectFilePart", physical))
    return remapShortcutKey("http", FILE_CONTEXT, physical)
  // A configured nextSection must reach the pane, never change the row's kind.
  return request.name === "f" ? null : request
}

export function requestTableHint(content: string, fileAction: boolean) {
  const translated = translateUi(content)
  if (!fileAction) return formatShortcutHints("http", "request", translated)
  return translated
    .split("[F]")
    .map((part) => formatShortcutHints("http", "request", part))
    .join(shortcutLabel("http", FILE_CONTEXT, "selectFilePart"))
}
