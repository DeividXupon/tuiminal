import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import type { ScrollBoxRenderable } from "@opentui/core"
import { useEffect, useRef } from "react"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import type { RunnerProjectSummary } from "../model/status"
import { EMPTY_RUNNER_SUMMARY, runnerProjectStatus } from "../model/status"
import type { RunnerProject } from "../model/types"
import { RUNNER_PROJECT_TAB_SHORTCUTS } from "../model/workspace"
import type { RunnerColorPart } from "../rendering/status"
import { runnerColoredText } from "../rendering/status"
import { RunnerProjectTab } from "../ui/RunnerProjectTab"

export type RunnerHeaderProps = {
  projectTabAreaWidth: number
  openedProjects: RunnerProject[]
  projectRoot: string
  projectSummaries: Map<string, RunnerProjectSummary>
  projectTabWidth: number
  switchProject: (root: string) => void
  closeProject: (root: string) => void
  newProjectWidth: number
  newProjectLabel: "[N] Nova aba"
  openProjectPicker: () => Promise<void>
  summaryParts: RunnerColorPart[]
}
export function RunnerHeader({
  openedProjects,
  projectRoot,
  projectSummaries,
  projectTabWidth,
  switchProject,
  closeProject,
  newProjectLabel,
  openProjectPicker,
  summaryParts,
}: RunnerHeaderProps) {
  const tabsRef = useRef<ScrollBoxRenderable | null>(null)
  const selectedIndex = openedProjects.findIndex((project) => project.path === projectRoot)
  useEffect(() => {
    const tabs = tabsRef.current
    if (!tabs) return
    const left = selectedIndex * projectTabWidth
    if (left < tabs.scrollLeft) tabs.scrollTo({ x: left, y: 0 })
    else if (left + projectTabWidth > tabs.scrollLeft + tabs.viewport.width)
      tabs.scrollTo({ x: left + projectTabWidth - tabs.viewport.width, y: 0 })
  }, [selectedIndex, projectTabWidth])
  return (
    <box
      id="runner-header"
      style={{
        height: 2,
        flexShrink: 0,
        flexDirection: "column",
        backgroundColor: COLORS.panel,
        paddingLeft: 1,
        paddingRight: 1,
        marginBottom: 0,
      }}
    >
      <scrollbox
        ref={tabsRef}
        id="runner-project-tabs"
        scrollX
        scrollY={false}
        scrollbarOptions={{ visible: false }}
        contentOptions={{ flexDirection: "row" }}
        style={{
          height: 1,
          flexShrink: 1,
        }}
      >
        {openedProjects.map((project, index) => {
          const shortcut = RUNNER_PROJECT_TAB_SHORTCUTS[index]
          if (!shortcut) return null
          const selected = project.path === projectRoot
          return (
            <RunnerProjectTab
              key={project.path}
              project={project}
              index={index}
              shortcut={shortcut}
              selected={selected}
              status={runnerProjectStatus(
                projectSummaries.get(project.path) ?? EMPTY_RUNNER_SUMMARY,
              )}
              width={projectTabWidth}
              onSelect={() => switchProject(project.path)}
              onClose={() => closeProject(project.path)}
            />
          )
        })}
      </scrollbox>
      <box style={{ height: 1, flexDirection: "row", justifyContent: "space-between" }}>
        <InlineButton
          id="runner-project-new"
          label={newProjectLabel}
          accent={COLORS.runner}
          onPress={() => void openProjectPicker()}
        />
        <text
          id="runner-project-summary"
          content={runnerColoredText(summaryParts)}
          style={{
            fg: COLORS.muted,
            flexShrink: 0,
          }}
        />
      </box>
    </box>
  )
}
