import { type InputRenderable, RenderableEvents } from "@opentui/core"
import { translateUi } from "@xupon/tuiminal-core/i18n/index"
import {
  COLORS,
  isTerminalTtsBashFunction,
  TERMINAL_TTS_ENGINES,
  terminalTtsTarget,
  type TerminalTtsEngine,
  type TerminalTtsSettings,
} from "@xupon/tuiminal-core/settings/theme"
import { InlineButton } from "@xupon/tuiminal-core/ui/InlineButton"
import { type RefObject, useEffect, useState } from "react"
import { type TtsControl, useTerminalTtsNavigation } from "../hooks/use-terminal-tts-navigation"
import { useTerminalTtsSettings } from "../hooks/use-terminal-tts-settings"
import { ConfigurationDetailHeader } from "./ConfigurationDetailHeader"
import { TerminalTtsOption } from "./TerminalTtsOption"

export function TerminalTtsSettingsDetail({
  active,
  onBack,
  tts,
  onChange,
  notice,
  compact,
  contentWidth,
}: {
  active: boolean
  onBack: () => void
  tts: TerminalTtsSettings
  onChange: ((tts: TerminalTtsSettings) => void) | undefined
  notice: string
  compact: boolean
  contentWidth: number
}) {
  const [text, setText] = useState("")
  const { engines, detecting, playing, status, refresh, listen, stop } = useTerminalTtsSettings()
  const available = engines.filter((engine) => engine.available).map((engine) => engine.id)
  const custom = tts.engine === "custom"
  const target = terminalTtsTarget(tts)
  const canTest =
    !detecting &&
    !!tts.engine &&
    !!target &&
    available.includes(tts.engine) &&
    !!text.trim() &&
    text.length <= 1000
  const choose = (engine: TerminalTtsEngine) => {
    stop()
    onChange?.({ ...tts, engine })
  }
  const toggle = (event: "question" | "completed") => onChange?.({ ...tts, [event]: !tts[event] })
  const testVoice = () => {
    if (canTest) void listen(target, text)
  }
  const saveFunction = (name: string) => {
    stop()
    const next = { ...tts }
    if (name) next.bashFunction = name
    else delete next.bashFunction
    onChange?.(next)
    navigation.select("configuration-tts-function")
  }
  const controls: TtsControl[] = [
    { id: "configuration-tts-question", toggle: true, activate: () => toggle("question") },
    { id: "configuration-tts-completed", toggle: true, activate: () => toggle("completed") },
    ...TERMINAL_TTS_ENGINES.map(({ id }) => ({
      id: `configuration-tts-engine-${id}`,
      disabled: detecting || !available.includes(id),
      activate: () => choose(id),
    })),
    {
      id: "configuration-tts-engine-custom",
      disabled: detecting || !available.includes("custom"),
      activate: () => choose("custom"),
    },
    ...(custom
      ? [
          {
            id: "configuration-tts-function",
            activate: () => navigation.edit("configuration-tts-function"),
          },
        ]
      : []),
    { id: "configuration-tts-refresh", disabled: detecting, activate: () => void refresh() },
    { id: "configuration-tts-text", activate: () => navigation.edit("configuration-tts-text") },
    { id: "configuration-tts-preview", disabled: !canTest, activate: testVoice },
    { id: "configuration-tts-stop", disabled: !playing, activate: stop },
  ]
  const navigation = useTerminalTtsNavigation({ active, controls, status, onBack })
  const detectionFailed =
    status === "Não foi possível detectar os mecanismos de voz. Tente novamente."
  const selected = (id: string) => active && navigation.cursor === id
  const activate = (id: string) => {
    const control = controls.find((item) => item.id === id)
    if (!control || control.disabled) return
    navigation.select(id)
    control.activate()
  }
  useEffect(() => {
    if (!active) stop()
  }, [active, stop])

  return (
    <box
      id="configuration-tts-form"
      ref={navigation.form}
      focusable
      style={{ width: "100%", flexShrink: 0 }}
    >
      <ConfigurationDetailHeader
        section="terminalTts"
        notice={notice}
        compact={compact}
        contentWidth={contentWidth}
        hint=""
      />
      <text
        content={translateUi(
          "Lê respostas finais, perguntas e aprovações dos agentes integrados, identificados pela cor.",
        )}
        style={{ fg: COLORS.muted, flexShrink: 0 }}
      />
      <text
        content={translateUi("EVENTOS")}
        style={{ marginTop: 1, height: 1, flexShrink: 0, fg: COLORS.terminal }}
      />
      {(["question", "completed"] as const).map((event) => (
        <TerminalTtsOption
          key={event}
          id={`configuration-tts-${event}`}
          label={`${tts[event] ? "☑" : "☐"} ${translateUi(event === "question" ? "Pergunta ou aprovação" : "Tarefa concluída")}`}
          selected={selected(`configuration-tts-${event}`)}
          width={contentWidth}
          onPress={() => activate(`configuration-tts-${event}`)}
        />
      ))}
      <text
        content={translateUi("Mecanismos de voz · atraso estimado")}
        style={{ marginTop: 1, fg: COLORS.terminal, flexShrink: 0 }}
      />
      {TERMINAL_TTS_ENGINES.map(({ id, label, estimatedLatency }) => (
        <TerminalTtsOption
          key={id}
          id={`configuration-tts-engine-${id}`}
          label={`${tts.engine === id ? "●" : "○"} ${label}`}
          detail={
            detecting
              ? translateUi("Detectando…")
              : !available.includes(id)
                ? translateUi("Indisponível")
                : estimatedLatency
          }
          disabled={detecting || !available.includes(id)}
          selected={selected(`configuration-tts-engine-${id}`)}
          width={contentWidth}
          onPress={() => activate(`configuration-tts-engine-${id}`)}
        />
      ))}
      <TerminalTtsOption
        id="configuration-tts-engine-custom"
        label={`${custom ? "●" : "○"} ${translateUi("Personalizado (Bash)")}`}
        detail={
          detecting
            ? translateUi("Detectando…")
            : available.includes("custom")
              ? ""
              : translateUi("Requer Bash (Git Bash no Windows).")
        }
        disabled={detecting || !available.includes("custom")}
        selected={selected("configuration-tts-engine-custom")}
        width={contentWidth}
        onPress={() => activate("configuration-tts-engine-custom")}
      />
      {custom && (
        <TerminalTtsFunctionField
          input={navigation.functionInput}
          name={tts.bashFunction ?? ""}
          selected={selected("configuration-tts-function")}
          onEdit={() => navigation.edit("configuration-tts-function")}
          onSave={saveFunction}
        />
      )}
      <InlineButton
        id="configuration-tts-refresh"
        label="Detectar novamente"
        selected={selected("configuration-tts-refresh")}
        disabled={detecting}
        onPress={() => activate("configuration-tts-refresh")}
      />
      {detectionFailed && (
        <text
          id="configuration-tts-status"
          content={translateUi(status)}
          style={{ fg: COLORS.warning, flexShrink: 0 }}
        />
      )}
      {!detecting && !available.length ? (
        <text
          content={translateUi("Nenhum mecanismo de voz compatível foi encontrado.")}
          style={{ fg: COLORS.warning, flexShrink: 0 }}
        />
      ) : null}
      {!detecting && available.length > 0 && (!tts.engine || !available.includes(tts.engine)) ? (
        <text
          content={translateUi("Selecione um mecanismo disponível para testar.")}
          style={{ fg: COLORS.warning, flexShrink: 0 }}
        />
      ) : null}
      <text
        content={translateUi("TESTAR VOZ")}
        style={{ marginTop: 1, height: 1, flexShrink: 0, fg: COLORS.terminal }}
      />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Enter and mouse both enter the native input. */}
      <box
        id="configuration-tts-text"
        onMouseDown={() => navigation.edit("configuration-tts-text")}
        style={{
          height: 2,
          flexDirection: "row",
          flexShrink: 0,
          backgroundColor: selected("configuration-tts-text") ? COLORS.panelRaised : COLORS.panel,
        }}
      >
        <text
          content={selected("configuration-tts-text") ? "▸ " : "  "}
          style={{ width: 2, fg: COLORS.focus }}
        />
        <box style={{ flexGrow: 1, minWidth: 0 }}>
          <text
            content={translateUi("Texto para testar a voz")}
            style={{ height: 1, fg: COLORS.muted }}
          />
          <input
            id="configuration-terminal-tts-input"
            ref={navigation.input}
            value={text}
            placeholder={translateUi("Digite uma frase e pressione Enter")}
            onInput={setText}
            onMouseDown={() => navigation.edit("configuration-tts-text")}
            onSubmit={testVoice}
            style={{
              width: "100%",
              flexShrink: 0,
              backgroundColor: COLORS.panelRaised,
              textColor: COLORS.text,
              focusedBackgroundColor: COLORS.panelRaised,
              focusedTextColor: COLORS.text,
            }}
          />
        </box>
      </box>
      {text.length > 1000 ? (
        <text
          content={translateUi("Digite de 1 a 1.000 caracteres para testar a voz.")}
          style={{ fg: COLORS.warning, flexShrink: 0 }}
        />
      ) : null}
      <box style={{ flexDirection: "row", gap: 1, height: 1, flexShrink: 0 }}>
        <InlineButton
          id="configuration-tts-preview"
          label="Testar voz"
          selected={selected("configuration-tts-preview")}
          disabled={!canTest}
          onPress={() => activate("configuration-tts-preview")}
        />
        <InlineButton
          id="configuration-tts-stop"
          label="Parar"
          selected={selected("configuration-tts-stop")}
          disabled={!playing}
          onPress={() => activate("configuration-tts-stop")}
        />
      </box>
      {!detectionFailed && (
        <text
          id="configuration-tts-status"
          content={translateUi(status)}
          style={{ fg: COLORS.muted, flexShrink: 0 }}
        />
      )}
      <text
        content={translateUi("O som toca no computador onde o Tuiminal está executando.")}
        style={{ fg: COLORS.muted, flexShrink: 0 }}
      />
    </box>
  )
}

function TerminalTtsFunctionField({
  input,
  name,
  selected,
  onEdit,
  onSave,
}: {
  input: RefObject<InputRenderable | null>
  name: string
  selected: boolean
  onEdit: () => void
  onSave: (name: string) => void
}) {
  const [draft, setDraft] = useState<string>()
  const [invalid, setInvalid] = useState(false)
  useEffect(() => {
    const field = input.current
    const discardDraft = () => {
      setDraft(undefined)
      setInvalid(false)
    }
    field?.on(RenderableEvents.BLURRED, discardDraft)
    return () => {
      field?.off(RenderableEvents.BLURRED, discardDraft)
    }
  }, [input])

  const submit = () => {
    const value = draft ?? name
    if (value && !isTerminalTtsBashFunction(value)) {
      setInvalid(true)
      return
    }
    onSave(value)
  }

  return (
    /* biome-ignore lint/a11y/noStaticElementInteractions: Enter and mouse both enter the native input. */
    <box
      id="configuration-tts-function"
      onMouseDown={onEdit}
      style={{ flexShrink: 0, backgroundColor: selected ? COLORS.panelRaised : COLORS.panel }}
    >
      <text content={translateUi("Função do Bash em ~/.bashrc")} style={{ fg: COLORS.muted }} />
      <input
        id="configuration-tts-function-input"
        ref={input}
        value={draft ?? name}
        onInput={setDraft}
        onMouseDown={onEdit}
        onSubmit={submit}
        placeholder={translateUi("Digite o nome e pressione Enter")}
        style={{
          width: "100%",
          backgroundColor: COLORS.panelRaised,
          textColor: COLORS.text,
          focusedBackgroundColor: COLORS.panelRaised,
          focusedTextColor: COLORS.text,
        }}
      />
      {invalid && (
        <text
          content={translateUi(
            "Use até 64 letras, dígitos ou sublinhados. Comece com letra ou sublinhado.",
          )}
          style={{ fg: COLORS.warning }}
        />
      )}
    </box>
  )
}
