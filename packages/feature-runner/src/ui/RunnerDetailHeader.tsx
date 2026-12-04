import { displayWidth, translateUi } from "@xupon/tuiminal-core/i18n/index"
import { COLORS } from "@xupon/tuiminal-core/settings/theme"
import { formatDuration } from "../rendering/presentation"
import { RunnerFlowStatus } from "./RunnerFlowStatus"
import { RunnerExecutionStatus } from "./RunnerExecutionStatus"
import type { RunnerLogPanelProps } from "./runner-view-types"

export function RunnerDetailHeader({
  selectedExecution: execution,
  selectedCommand: command,
  projectName,
  previousExecution,
  attempt,
  now,
  selectedFlow,
  flowStates = [],
  commands = [],
  logWidth,
}: Pick<
  RunnerLogPanelProps,
  | "selectedExecution"
  | "selectedCommand"
  | "projectName"
  | "previousExecution"
  | "attempt"
  | "now"
  | "selectedFlow"
  | "flowStates"
  | "commands"
  | "logWidth"
>) {
  if (selectedFlow)
    return (
      <scrollbox id="runner-flow-details" scrollY style={{ maxHeight: 7, flexShrink: 0 }}>
        <text content={selectedFlow.label} fg={COLORS.text} />
        {selectedFlow.stages.map((stage, index) => (
          <text
            key={stage.commandIds.join("\0")}
            content={`${index + 1}. ${stage.commandIds
              .map((id) => commands.find((item) => item.id === id)?.label ?? id)
              .join(" + ")} · ${translateUi(stage.waitFor === "started" ? "iniciado" : "sucesso")}`}
            fg={COLORS.muted}
          />
        ))}
        <RunnerFlowStatus states={flowStates} commands={commands} />
      </scrollbox>
    )
  return (
    <box id="runner-detail-header" style={{ flexShrink: 0, backgroundColor: COLORS.panelRaised }}>
      <text
        content={execution?.label ?? command?.label ?? translateUi("LOG DO PROCESSO")}
        fg={COLORS.text}
        height={1}
      />
      {execution ? (
        <RunnerExecutionStatus execution={execution} now={now} width={logWidth} />
      ) : (
        <text content={`◇ ${translateUi("NUNCA EXECUTADO")}`} fg={COLORS.muted} height={1} />
      )}
      <scrollbox
        id="runner-command-detail"
        scrollX
        scrollY
        style={{
          height: Math.min(
            3,
            Math.max(
              1,
              Math.ceil(
                displayWidth(execution?.displayCommand ?? command?.displayCommand ?? "") /
                  Math.max(1, logWidth),
              ),
            ),
          ),
          flexShrink: 0,
        }}
      >
        <text
          content={execution?.displayCommand ?? command?.displayCommand ?? ""}
          fg={COLORS.muted}
        />
      </scrollbox>
      <text
        id="runner-command-detail-meta"
        content={`${execution?.projectName ?? projectName ?? ""} · ${translateUi("Tentativa")} ${attempt ?? 0} · ${formatDuration(execution ? (execution.endedAt ?? now) - execution.startedAt : 0)}`}
        fg={COLORS.muted}
        height={1}
      />
      {previousExecution ? (
        <text
          id="runner-previous-execution"
          content={translateUi("Execução anterior · logs preservados")}
          fg={COLORS.warning}
          height={1}
        />
      ) : null}
    </box>
  )
}
