import {
  type EmbeddedTerminalOptions,
  EmbeddedTerminalRenderable,
  MouseButton,
  type MouseEvent,
  type RenderContext,
} from "@opentui/core"
import { displayWidth } from "@xupon/tuiminal-core/i18n/index"
import { openTerminalWebLink } from "../services/open-terminal-web-link"

type LinkPress = { x: number; y: number; url: URL; cancelled: boolean }

function bareUrl(text: string) {
  const url = text.replace(/[.,;:!?]+$/, "")
  if (!url.endsWith(")")) return url
  const closing = url.match(/\)+$/)?.[0].length ?? 0
  const excess = url.split(")").length - url.split("(").length
  return url.slice(0, url.length - Math.min(closing, Math.max(0, excess)))
}

export class TerminalPaneRenderable extends EmbeddedTerminalRenderable {
  onPaneActivate: (() => void) | undefined
  private linkPress: LinkPress | undefined

  constructor(
    ctx: RenderContext,
    options: EmbeddedTerminalOptions & { onPaneActivate?: () => void },
  ) {
    super(ctx, options)
    this.onPaneActivate = options.onPaneActivate
  }

  private webLinkAt(event: MouseEvent) {
    const column = event.x - this.screenX
    if (column < 0 || column >= this.width) return undefined
    const line = this.screen().lines[event.y - this.screenY]
    if (line === undefined) return undefined
    for (const match of line.matchAll(/https?:\/\/[^\s<>"'`]+/gi)) {
      const text = bareUrl(match[0])
      const start = displayWidth(line.slice(0, match.index))
      const end = start + displayWidth(text)
      // A URL ending at the last cell may continue on the next row.
      if (column >= start && column < end && end < this.width) return URL.parse(text)
    }
    return undefined
  }

  private beginLinkPress(event: MouseEvent) {
    this.linkPress = undefined
    if (!event.modifiers.alt || event.modifiers.ctrl || event.modifiers.shift) return false
    const url = this.webLinkAt(event)
    if (!url) return false
    // OpenTUI starts text selection before dispatching a left-button press.
    this.ctx.clearSelection()
    this.linkPress = { x: event.x, y: event.y, url, cancelled: false }
    this.focus()
    return true
  }

  private handleLinkGesture(event: MouseEvent) {
    if (event.type === "down" && event.button === MouseButton.LEFT) {
      return this.beginLinkPress(event)
    }
    const press = this.linkPress
    if (!press) return false
    if (
      event.type === "drag" ||
      (event.type === "out" && (event.x !== press.x || event.y !== press.y))
    )
      press.cancelled = true
    if (event.type === "drag") return true
    if (event.type !== "up" || event.button !== MouseButton.LEFT) return false
    this.linkPress = undefined
    if (!press.cancelled && event.modifiers.alt && event.x === press.x && event.y === press.y) {
      const url = this.webLinkAt(event)
      if (url?.href === press.url.href) openTerminalWebLink(url)
    }
    return true
  }

  override processMouseEvent(event: MouseEvent) {
    if (event.type === "down") this.onPaneActivate?.()
    if (this.handleLinkGesture(event)) {
      event.preventDefault()
      event.stopPropagation()
    } else {
      super.processMouseEvent(event)
    }
    if (
      event.type === "up" &&
      event.button === MouseButton.LEFT &&
      event.isDragging &&
      event.defaultPrevented
    ) {
      const selection = this.ctx.getSelection()
      // OpenTUI routes Ctrl+click to the selection first, even after an empty click.
      if (selection?.touchedRenderables.includes(this) && !selection.selectedRenderables.length) {
        this.ctx.clearSelection()
      }
    }
  }
}
