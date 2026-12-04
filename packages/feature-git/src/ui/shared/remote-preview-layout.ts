import { LAYOUT } from "@xupon/tuiminal-core/settings/theme"
import type { RemotePreviewSettings } from "../../model/remote-config"

export type RemoteDashboardPanes = ReturnType<typeof remoteDashboardPanes>

export function remoteDashboardPanes(
  layout: "side-by-side" | "stacked" | "single",
  terminalWidth: number,
  preview: RemotePreviewSettings,
  focus: "list" | "preview",
) {
  const stacked = layout === "stacked"
  const listVisible = layout !== "single" || focus === "list"
  const previewVisible = focus === "preview" || (layout !== "single" && preview.open)
  const availableWidth = Math.max(1, terminalWidth - LAYOUT.outerPadding * 2)
  const splitWidth = availableWidth - LAYOUT.gap
  const previewWidth =
    layout === "side-by-side" && previewVisible
      ? Math.round(splitWidth * preview.widthRatio)
      : availableWidth
  const listWidth =
    layout === "side-by-side" && previewVisible ? splitWidth - previewWidth : availableWidth
  const direction = stacked
    ? preview.mobilePosition === "inverted"
      ? ("column-reverse" as const)
      : ("column" as const)
    : preview.position === "inverted"
      ? ("row-reverse" as const)
      : ("row" as const)

  return {
    direction,
    listVisible,
    previewVisible,
    listWidth,
    previewWidth,
    listGrow: stacked ? 1 - preview.mobileHeightRatio : 0,
    previewGrow: stacked ? preview.mobileHeightRatio : 0,
    basis: stacked ? (0 as const) : ("auto" as const),
  }
}
