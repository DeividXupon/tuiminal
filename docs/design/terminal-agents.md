# Terminal agent activity MVP

This is the current contract for agent observation inside the first-party
[Terminal workspace](terminal.md). It is local, best effort, and read only. It
never approves a request, submits input, installs an integration, reads agent
credentials/session files, or modifies the opened project.

## Herdr reference

The reference was reviewed at
[`herdrdev/herdr@d59d0603d53bb88c5320ea508a4fb9858b61af68`](https://github.com/herdrdev/herdr/tree/d59d0603d53bb88c5320ea508a4fb9858b61af68)
(Apache-2.0). This MVP is an independent TypeScript implementation of a smaller
workflow, not a bundled copy of Herdr or its manifest engine.

Herdr separates several concerns:

1. **Identity:** foreground process/job inspection, executable aliases and runtime
   entry points identify the agent. Wrapper hints can identify otherwise opaque
   foreground commands. Agent-looking text in arbitrary arguments is not identity.
2. **Screen evidence:** prioritized TOML manifests inspect regions of the live
   bottom buffer, including prompt boxes, current controls and activity rows.
   Supported title/progress OSC sequences also contribute. Scrolling the viewport
   does not move the detector into historical output. Transcript viewers can skip
   an update. The manifests distinguish strong visible controls from weak matches.
3. **Authority:** complete lifecycle integrations for agents such as OpenCode,
   Kimi and Pi supply authoritative states when active. Screen detection is not a
   competing authority for those integrations. Other integrations, including
   Codex and Claude, provide session identity without covering the full lifecycle;
   their states remain screen driven. Custom reports have source ownership,
   sequence ordering and release handling. Process exit retires matching authority.
4. **Stability:** pending weak working-to-idle transitions are rechecked (100 ms,
   three confirmations, with a 700 ms cap). Explicit visible idle can bypass that
   hold. Acquisition suppresses false initial completion. State and metadata are
   independent; arbitrary summaries and titles do not themselves define lifecycle.
5. **Presentation:** the semantic states are `working`, `blocked`, `idle` and
   `unknown`. `done` is an idle result the client has not seen. Viewing acknowledges
   it. Attention rolls up through panes, tabs and workspaces.

Relevant reference files are `src/detect/mod.rs`, `src/detect/manifest.rs`,
`src/detect/manifests/`,
`src/pane/agent_detection.rs`, `src/terminal/state.rs`, `src/pane/state.rs`,
`src/app/actions.rs`, and `src/integration/assets/opencode/herdr-agent-state.js`.
The public [agent documentation](https://herdr.dev/docs/agents/) and
[integration documentation](https://herdr.dev/docs/integrations/) explain the
same separation. Herdr's current known-agent unmatched-screen fallback is idle;
Tuiminal deliberately uses unknown instead.

## MVP observation pipeline

A cancellable process snapshot runs every two seconds while there are sessions.
The same snapshot updates automatic terminal names from foreground executables.
Naming and the agent list share process identity rules, including recognized
runtime entry points, so a Codex process reported as `MainThread` is named `codex`.
Screen activity does not determine terminal names. Manual names take priority;
the [workspace contract](terminal.md) defines naming and restart behavior.
For native terminals it follows each owned shell's descendants. For tmux it
resolves the owned window pane's shell PID, or the explicitly mirrored pane's PID,
rather than following a tmux client's process tree. Borrowed panes are observed
individually even when their window contains several agents. Mirrors supply sampled
screen captures; very short activity between captures can be missed. A separate
automatic discovery pass imports all panes from existing default/inherited tmux
servers and restores panes from Tuiminal's named server, with socket/pane
deduplication and per-execution dismissal of external mirrors on close. Plain
external shells remain in the tmux folder; recognized agents from any source enter
Agents. Processes outside discovered panes are not imported. POSIX `ps` job-control flags
exclude stopped, zombie and background candidates. Windows CIM lacks those flags,
so Windows uses the owned descendant tree as a best-effort fallback. Recognition
examines native executable names or runtime script/module entry points, never
arbitrary prompt arguments. Generic agent names and exact names registered in
`terminalAgentCommands` remain supported. A screen banner alone cannot keep an
old agent classified after another command starts.

Every PTY launch owns an independent OpenTUI native terminal observer with no
scrollback. The observer receives the same output and dimensions as the PTY,
including cursor motion, alternate screens and erasure. It has no UI listeners or
input path; generated terminal responses are drained and discarded. This is
necessary because `EmbeddedTerminalRenderable.screen()` reads a rendered viewport,
which can be stale when hidden or showing scrollback. Snapshots are composed only
when output/dimensions changed. Raw OSC title decoding is incremental across byte
chunks, bounded, and independent of the visible terminal.

Identified agents are sampled every 250 ms, even when their section or tool is
inactive. Local live-control profiles cover Codex, Claude Code, Gemini, OpenCode,
Amp, Antigravity, Cline, GitHub Copilot, Cursor Agent, Devin, Droid, Grok,
Hermes Agent, Kilo Code, Kimi Code, Kiro CLI, Letta Code, Maki, Muse, Pi,
Qoder CLI and Qwen Code. Supported OSC 0/2 title status supplements the screen
for Codex, Claude, Amp, Grok, Hermes, Kiro, Letta and Qwen. Some profiles have
only busy or blocker evidence: they stay unknown when no reliable live idle
control exists. OMP and MastraCode are identified by name but remain unknown
without an authoritative integration or safe local screen signal. Idle Codex
titles only finish a turn after an observed busy title; an arbitrary shell title
cannot claim completion. Codex's live elapsed-time row also counts as working when
its `esc to interrupt` hint is clipped with an ellipsis to fit a narrow pane, as long
as the elapsed time and `esc` prefix remain visible. A later response/completion row
still invalidates a historical activity row. Viewer screens preserve state.
The OpenCode profile treats its bottom `esc interrupt` control as working even when
the same row also contains command hints, and treats the idle `ctrl+p commands`
footer as an explicit prompt. Its current tool rows refine working into reading,
searching, thinking, writing or running without using conversation prose.
Other identified agents enter the Agents list but have unknown activity until a
profile exists. This is a fixed, independent TypeScript subset, not Herdr's
TOML manifest engine or its lifecycle integration coverage. No agent hook installation, agent socket API, remote rule updates,
session restore or agent metadata API is included in this MVP. The optional tmux
transport and explicit mirrors are described in the [workspace contract](terminal.md).

## States and presentation

| Marker | State | Meaning |
| --- | --- | --- |
| Animated loader | Working | Recognized live busy control or title signal |
| `!` | Needs your input | Recognized approval, question or permission UI |
| `✓` | Done, unseen | Observed work returned to a stable idle prompt while hidden |
| `○` | Idle | Initial waiting prompt, or completion already viewed |
| `?` | Unknown | Agent identity is known but current activity is not |

Sessions lists ordinary terminals with their process states; running recognized
agents appear only in Agents, including idle and unknown agents. In a mixed split,
only the ordinary terminal appears in Sessions, without changing the actual split.
A dedicated Agents list shows every running agent with its marker, name and localized
status. A separate line appears when a published task title or integrated prompt
fallback is available; otherwise the row has no title line or placeholder.
The list groups screen-observed native, tmux and external-terminal
agents under `Local • term`, then integrated structured sessions under
`Local • localhost`. These names describe the current transports without claiming a
real remote runtime. Keyboard navigation and Master Key numbering follow that visual
order. Compact layouts omit the subgroup headings while retaining the same order.
Integrated Codex, Claude Code and OpenCode sessions add an activity line with thinking, code, command,
user-visible text, and tool indicators; only the current public provider activity
pulses. Each agent session reserves the first available color from the ordered
twenty-color identity palette. Its working, blocked, done and idle marker/status and
the bright phase of its activity indicators share that color; unknown remains muted
gray. Closing a session releases its color for reuse without recoloring other
agents. Colored status markers and labels have a black or white background chosen
for greater contrast with their assigned text color, in both normal and compact
rows. This background covers only the status text and includes idle; unknown remains neutral.
While an agent has a pending question or approval, its whole sidebar item pulses
with up to an 8% tint of its reserved color over the normal or selected row background.
The tint fades continuously lighter and darker along a cosine curve, without abrupt
on/off changes. Each new pending-input episode starts with three 200 ms cycles over
600 ms, then repeats 1,200 ms cycles until the input is resolved. A shared 25 ms clock
drives the fade while questions are pending; other animations keep their 100 ms pace.
The selected, visible agent pulses too. Asynchronous Codex questions keep pulsing
while it continues working. When the turn ends, the pulse stops even if no answer
was submitted and the row shows the turn's resulting state.
Pending input takes precedence in the row's marker and status label (`! Aguardando`),
including compact rows. Answering restores the latest underlying activity or state;
background work and its activity indicators continue independently. An accepted new
ordinary prompt also supersedes older asynchronous questions, so the status does not
remain waiting when the user continues outside the question's answer controls.
Metadata updates, selection and layout changes do not restart the burst. Status
contrast backgrounds remain readable throughout; no focus or input is changed.
Empty space before and between the metadata tags uses this reserved color,
including while idle; tag, button and terminal-content backgrounds stay unchanged.
Reordering, compact
layouts, sidebar pinning and temporary reconnects retain the assignment. If all
twenty colors are occupied, new agents use the least occupied
color, breaking ties in palette order. Provider wordmarks retain their own branding.
Always use the broadly supported `...`, `{}`, `>_`, `txt`, and `●` markers so the
activity line does not depend on a patched font. Distribute the five markers across
the available line with space between them. `txt` covers public `agentMessage`
updates and final answers as well as plan updates. When the agent is stopped, all
activity markers remain inactive and the first-line state represents it. A row
activates the existing pane without acknowledging other results. Compact status
labels keep the list readable; the done marker continues to mean unseen completion.
Provider names use the active palette in Agents, the provider picker and resume rows:
Codex is gray, Claude is orange, and OpenCode pairs a gray `Open` with a high-contrast
`Code`. Neutral badge backgrounds support Codex and OpenCode, while Claude uses a warm
badge background. The semantic palette colors adapt this treatment for dark and light themes.
The agent list has its own bounded scroll area and uses single-line rows on very
short layouts so running agents remain accessible. Compact rows prefer the task
title to the agent label when one is available, retaining the status marker.
Overflowing task titles scroll by one grapheme every 100 ms, after holding the start
for two seconds. They hold the final window for one second, jump directly to the
start, and repeat. Fitting titles stay still; title or available-width changes restart
the cycle. The animation also applies to compact rows and pinned sidebars.
Sections stay in their chosen folders as agents start, change state and stop;
there is no automatic AI folder. Working markers and integrated-agent activity
indicators animate in Agents using one shared clock, normally ticking at 100 ms and
at 25 ms while a question fades. The timer stops when no
running agent is working or blocked, no integrated session remains and no task title overflows;
it also stops when the Terminal tool is inactive and on unmount. Animation updates only the
sidebar and preserves scrolling, focus and terminal instances. Color supplements
the marker rather than being the only signal.

An offscreen transition into `blocked` or `done` emits one global notification
per agent/state transition. Merely changing task metadata or redrawing the same
state does not notify again. Visible panes, including both halves of a split,
do not pop a redundant alert. A notification click opens the exact existing
session in Terminal and dismisses the card; its close control only dismisses.
The notification does not take keyboard focus, submit input, or auto-approve.

### Agent sounds

Only Term Agents exposes the **Agent sounds** settings category. Question/approval,
successful completion, and error each have a persisted sound choice or **No sound**.
Questions offer `question_004`, `question_003`, and `question_002`; completion offers
`select_004`, `select_005`, and `select_006`; errors offer `error_005`. The first
recording in each list is the default. `[1/2/3]` selects an event, `[H/L/←/→]`
changes its recording, and `[P]` previews it. Mouse controls offer the same actions.
Preview failures report unavailable playback or an audio-output failure inline.
Leaving the category cancels its preview.

Sounds are independent of visual toast visibility. Integrated providers use live
lifecycle transitions, while screen-only agents require the existing confirmed
idle observation after work. Hydrating or reopening a completed task, repeated
state snapshots, title changes, and acknowledging completion do not replay sounds.
Explicit failed turns and agent process failures play the error sound; interrupted
turns and unknown activity do not imply success. Ordinary shell exits do not play
agent sounds. An unstructured agent's textual error output is not classified.

The seven Kenney Interface Sounds 1.0 recordings (CC0) are embedded as base64 PCM
WAV in the Terminal payload, with source hashes and the upstream license retained.
No project files, external downloads, or project-local executables are needed for
playback. One owned player runs at a time, using `afplay` on macOS, Windows
PowerShell SoundPlayer, or installed Linux `pw-play`, `paplay`, then `aplay`.
Playback has a five-second deadline; cancellation/shutdown retires its child before
removing its temporary directory. Automatic playback failure leaves visual alerts
usable. Tests/demos set `TUIMINAL_AGENT_SOUNDS=0` to disable automatic playback.
Audio plays on the machine running Tuiminal, including for integrated remote
agents; running Tuiminal itself over SSH does not forward audio to the client.

A live working row keeps its existing animated loader in the first line. Agents
already discovered in tmux remain best-effort screen observations, so their rows do
not present structured activity indicators. Activating a tmux agent shows an
informational notification that running the agent through Tuiminal enables more
features. This does not change the borrowed process, send it input, or imply that
Tuiminal can access its reasoning.

### Speech settings (TTS)

Term Agents also exposes **Voice (TTS)**. `terminalTts` in `settings.json` stores
independent `question` and `completed` booleans (both default to false) and an
`engine` choice (`espeak-ng`, `say`, `sapi5`, `custom`, or null before selection). Enabled
events speak live final answers after successful completion and the public text of
questions or approval requests from integrated providers. Existing sound notifications
remain independent. Each announcement begins with the localized reserved color name
and “speaking:”, for example **Azul claro falando: …** in Brazilian Portuguese.
The same stored color assignment drives the sidebar and speech.

Codex uses selected-thread public `agentMessage` finals, successful turn completion,
blocking/nonblocking questions, asynchronous question items, and approval requests.
Claude hooks provide `Stop.last_assistant_message`, `AskUserQuestion`, permission
requests and input notifications. OpenCode uses live root-session question/permission
or v2 form events and final text hydrated after an observed successful completion.
Repeated events are deduplicated per launch; loaded history, reasoning, intermediate
commentary, failed/interrupted turns and unrelated sessions do not trigger speech.
Screen-only agents and Claude background roster attachments do not expose these
public message bodies and do not synthesize them from terminal output. Speaking never
submits answers or approval decisions. Automatic playback failure leaves the normal
agent controls usable. Tests/demos set `TUIMINAL_AGENT_TTS=0` to suppress automatic speech.

Opening the category silently probes installed engines on the host running Tuiminal.
eSpeak NG is discovered through PATH and standard Windows installation directories;
macOS `say` is available only on macOS, and Windows PowerShell probes SAPI 5 voices
only on Windows. Unavailable engines remain visible but cannot be selected. A saved
unavailable choice is retained and disables testing until an available engine is
selected. The **Detect again** action refreshes detection without installing software
or changing preferences.

Engine rows show estimated delay instead of an **Available** label: eSpeak NG
**5–50 ms**, macOS `say` **50–200 ms**, and Microsoft SAPI 5 **50–300 ms**.
These are reference estimates supplied for the
settings UI, not measurements from detection or playback. Detecting and unavailable
states remain explicit, and unavailable engines remain disabled.

The form groups Events, Speech engines and Test voice with spacing and one highlighted
control. Provider latency/status stays separate from the engine name, stacking on
narrow screens. A short notice explains the supported automatic speech events.
From category navigation, `[Enter]` enters the form. `[↑/↓]` or `[J/K]` and
`[Tab]`/`[Shift+Tab]` move through controls in visual order, wrapping and skipping
disabled engines/actions. `[Enter]` activates the selected control; `[Space]` also
toggles event checkboxes. Selecting the text field and pressing `[Enter]` starts
editing; `[Enter]` in the input or the **Test voice** button speaks 1–1,000 characters.
`[Tab]`/`[Shift+Tab]` leave editing and move to the next/previous enabled control.
`[Esc]` first leaves the input, then returns to category navigation, then closes
settings. Typing retains literal application shortcuts. Individual `1`, `2`, `U`,
`I`, `P` and `S` bindings are absent; the footer shows navigation rather than
per-action keys. Mouse controls retain the same selection and activation behavior.
The selected control scrolls into view after layout, including after resize.
New action feedback scrolls into view when it fits alongside the selected control.
The form scrolls with the mouse wheel or `[PgUp/PgDn]` when a field is not being edited.
The test text is not persisted; failed playback preserves it for retry.

Built-in engines receive UTF-8 stdin without shell interpolation or SAPI XML interpretation.
eSpeak NG and macOS `say` use the UI language captured when each speech request is queued.
eSpeak NG always passes `-s 150 -p 50 -a 100 -g 3` (speed, pitch, amplitude and word
gap); macOS `say` always passes `-r 200`, including for Russian:

| UI language | eSpeak NG voice | `say` voice |
| --- | --- | --- |
| English | `en` | Daniel |
| Spanish | `es` | Paulina |
| Japanese | `ja` | Kyoko |
| Simplified Chinese | `cmn` | Tingting |
| Korean | `ko` | Yuna |
| Russian | `ru` | Milena |
| Brazilian Portuguese | `pt-br` | Luciana |

SAPI 5 uses its default voice. A missing requested voice produces the existing
playback failure feedback; no voice is downloaded automatically. The test input
remains the user's text and is not replaced with a fixed completion message.
Probes have a three-second deadline,
and each speech process has a thirty-second deadline. Automatic announcements are
serialized, bounded to 32 pending events and 40,000 characters per event, and split
into short Unicode-safe chunks so long answers are not rejected by the preview
input limit. Closing/restarting a session cancels its queued and active speech;
disabling its event or changing the engine cancels it within the playback settings
check interval (100 ms). Shutdown retires all queued and active jobs. A manual
preview replaces pending speech; **Stop**, engine changes, returning to category
navigation and leaving the category cancel that preview. Replacement waits for
the previous child to exit; probe/playback output never reaches the terminal.
Audio plays on the Tuiminal host; SSH does not forward it.

#### Custom Bash function

**Custom (Bash)** stores only the function name in the personal setting
`terminalTts.bashFunction`. Define the function in `~/.bashrc` on Linux or
macOS, or in the Git Bash home directory on Windows:

```bash
ex() {
  node "$HOME/scripts/manga.js" "$@"
}
```

Save `ex` with `[Enter]`. Saving an empty name disables custom playback.
Detection checks for Bash without starting it. Preview and enabled automatic
events start Bash in a temporary working directory. Bash loads its interactive
startup file, confirms the name refers to a function, and passes the text as a
single literal argument. The function handles credentials, performs synthesis
and waits for audio playback before returning. The user can export credentials
inside Bash or load them from a personal file in the function. Changing the
function cancels its queued and active announcements as well as any preview.

The function runs with the user's filesystem and network permissions. Use
personal code that you trust. Only the personal settings select the function.

## Integrated providers

Integrated agents use a closed, typed first-party provider registry; it is not a
plugin API or a user-configurable command manifest. A provider declares its process
profile, availability and optional capabilities for local or remote launch, resume,
structured activity, message history and project synchronization. UI actions consult
those capabilities rather than assuming that every integrated agent matches Codex.
Codex, Claude Code and OpenCode are available providers. Screen observation remains
independent from this registry and continues to recognize supported agents launched
elsewhere.

Before a local integrated launch, Tuiminal performs a bounded CLI version check. A
missing, unreadable or unsupported Codex, Claude Code or OpenCode installation opens
the shared compatibility modal instead of leaving only a failed terminal. `[Enter]`
opens one local `~/` shell with the detected version plus manual update and official
installer commands; Tuiminal never fills or runs them. Revalidation keeps the guide
open on failure and, on success, closes only that shell and retries the exact original
project and optional session. Remote compatibility failures use the same flow with
local and SSH shells in one split when both sides participate in the integration.

## Integrated Codex sessions

`[A] New agent`, and the empty workspace's matching action, open the provider selector.
Choosing Codex and a local project starts one owned `codex app-server` on localhost and
launches the official Codex terminal UI with `codex --remote` in a native PTY. With an
active profile, the project flow asks Local or Remote and collects that side's working directory before
launching. The user composes tasks and handles approvals in Codex's own interface. A
localhost WebSocket relay passes the CLI protocol through unchanged while Tuiminal
reads public thread, turn, and item events from the server stream. It never submits
agent input or approvals, and never reads private reasoning. The app-server, relay,
and PTY are stopped together when a local session closes. Local app-servers own
separate process groups, including any CLI launcher and native server child. Shutdown
waits for retirement, escalates after the graceful deadline, and retains cleanup
ownership on failure so reopening does not leave the previous server holding the
conversation. Temporary local servers used to list conversations follow the same
lifecycle. A remote session instead
first probes the official shared Codex daemon on its SSH host. The bounded probe must
validate both CLI versions, the directory, the remote account, `app-server daemon` and
`app-server proxy` capabilities, daemon startup and a valid `initialize` response
before any TUI is opened. Compatibility requires the exact local CLI, remote CLI,
daemon app-server and initialized app-server version; missing or invalid versions fail
closed. The probe parses the daemon lifecycle JSON and gives version/capability,
daemon startup and proxy initialization separate bounded deadlines. The
remote installation owns the daemon started or reused with `codex app-server daemon
start`. The probe closes only its proxy, then the session reconnects through `codex
app-server proxy`; closing the pane stops the local PTY, relay, and SSH proxy without
stopping that daemon or its active turns. A later remote resume reconnects to the same
shared daemon and passes the tagged remote cwd explicitly.

A remote capability or version failure opens a localized modal instead of the TUI. `[Esc]`
returns to the preserved new-launch or resume selection. `[Enter]` opens local `~/`
and remote SSH `~/` terminals in one split with detected versions, `codex update` and
the official POSIX installer alternative; it never types or runs a command. Revalidate
keeps that guide open on failure and, on success, closes only its two terminals before
retrying the exact original profile, cwd and optional thread. This guards an
experimental, version-dependent app-server protocol.

## Integrated Claude Code sessions

Choosing Claude Code and a project launches the official interactive `claude` TUI in
that directory. Claude Code 2.1.63 or newer receives a process-local `--settings` JSON
object containing HTTP hooks for session start/end, user prompts, tool lifecycle,
permission requests, notifications and successful stops. Claude Code 2.1.152 or newer
also receives `MessageDisplay`. Claude holds each displayed text chunk until that hook
answers, which adds the SSH round trip to remote text, so its timeout is one second.
Tuiminal never reads or
writes `~/.claude`, submits input, answers a permission request or returns a hook
decision. Existing user and managed settings remain authoritative; a policy may reject
the added loopback hook URL rather than being bypassed. The official TUI remains usable
when policy filters the hook; local launches fall back to bounded screen observation
until a valid hook event proves that structured observation is active.
Once hooks take ownership, the screen observer is retired and outstanding process
scans cannot replace hook state. Before that handoff, OSC title updates remain
display metadata and do not reset screen-observed activity.

For local and remote foreground launches, the owned hook receiver binds to a random
localhost port and uses an unguessable path.
It bounds request bodies, publishes a neutral response immediately, sanitizes display
text and projects events into the provider-neutral agent state and message-history
models. `UserPromptSubmit` starts an in-memory turn with thinking activity.
`PreToolUse` and `MessageDisplay` set the code, command, tool or text activity, which
holds until the next such signal or turn boundary because hooks expose no
model-generation event; display after `Stop` never reopens a turn.
`AskUserQuestion` and `ExitPlanMode` tool starts, and `PermissionRequest`, mark it
blocked. Pending tool IDs survive unrelated tool completions and displayed text;
their result or failure, a new prompt, or a turn/session boundary clears the wait.
This follows the public [Claude hook lifecycle](https://code.claude.com/docs/en/hooks).
`Stop` publishes the final assistant message
and authoritative successful completion. The task title is the session title Claude
publishes through OSC 0/2 (its `/rename` name or generated title, see
[Task titles](#task-titles)); the session's first prompt stands in only until one is
published. Prompts Claude submits itself, wrapped in one element such as
`<task-notification>`, still start a turn but never become the resume preview or the
fallback title. No private reasoning or transcript file is read. Detailed history is memory-only. A mode-0600 Tuiminal data file stores only a
UUID session ID, origin, directory, 60-character title, state and timestamps for
sessions Tuiminal started; prompt previews and final responses are not persisted. Resume
uses the exact `claude --resume <id>` only for UUID session IDs, cwd and original local origin or SSH profile, alias and
host. Explicit Master Key searches also query the official local
`claude agents --json --all` roster and merge background sessions discovered outside
Tuiminal with this index. Foreground conversations outside the index remain available
through Claude's own `/resume`; the search does not read private transcript files.
Local searches publish the index immediately, then allow three seconds for background
discovery. The roster has a 1 MiB output budget and retains at most 120 summaries;
failed or timed-out discovery preserves known conversations for filtering and resuming.

For SSH projects, Claude Code 2.1.285 or newer first tries to create an empty official
background session with a preselected UUID, then attaches its TUI, or attaches the
selected existing UUID. The official supervisor owns the worker. Its process-local
settings contain no HTTP hooks, so a persistent worker never retains a URL owned by a
disposable Tuiminal attachment. If the remote CLI rejects optional background dispatch
after safe cleanup, Tuiminal falls back to the pane-owned foreground hook and reverse
SSH tunnel used for older versions. Cancellation and cleanup failures remain fatal. If
attachment setup is cancelled or fails, Tuiminal stops only a background session
created by that launch and preserves a reused one. Tuiminal polls the supported
`claude agents --json --all` command for
`working`, `blocked`, `done`, `failed` and `stopped`; attachments for the same profile
and cwd share one non-overlapping five-second poller. Claude's `blocked` state also
classifies a finished reply that asks the user something, and an empty session starts
`blocked`, so the live `status` takes precedence: `waiting` is the only approval state and
`busy` or `shell` is working. Without a live prompt, `blocked` is done after this
attachment observed the turn and idle otherwise. The attached official TUI relays its
terminal title, so a spinner title marks the turn as working before the next poll and the
following `✳` title requests one immediate, non-overlapping poll to settle completion or
an open prompt; turns shorter than the interval are not missed. An unnamed session
reports its short ID as its name; that placeholder is not a task title. These sessions
use the `background` transport, which shows no per-tool activity row. It never reads the files under
`~/.claude/jobs`. Application shutdown removes only the attachment and observer, so an
in-progress turn continues.
Explicit pane close additionally resolves the public short ID and runs `claude stop`;
that close lease remains available after an attachment failure.
Persistent background sessions expose only that public state and the bounded resume row;
detailed hook history is unavailable for them. Process-local settings disable
automatic background worktree isolation for this launch so Live Diff and synchronization
continue to target the selected checkout. A successful remote completion publishes the
generic hydration marker used by automatic project sync; blocked, failed, stopped or
incomplete turns do not trigger it. Versions from 2.1.63 through 2.1.284 fall back to the
previous attached foreground TUI and pane-owned lifecycle; they do not invoke unsupported
background-agent commands.

## Integrated OpenCode sessions

Choosing OpenCode and a local project starts one owned `opencode serve` on loopback,
negotiates the public server generation, then launches the official TUI in a native PTY.
On POSIX, an owner-pipe supervisor retires that server if Tuiminal exits abruptly;
normal shutdown still awaits the same owned process.
OpenCode v2 uses `opencode --server <url> <cwd>`; legacy v1 uses
`opencode attach <url> --dir <cwd>`.
For a remote project, a version- and directory-scoped server runs on remote loopback;
the same official local TUI attaches through a disposable SSH local forward.
The v2 client omits a remote-only positional directory so it cannot attempt a local
`chdir`; the remote server working directory remains authoritative.
Neither path exposes a public listener. Local PTY, observer and server stop together.
For remote launches, PID, process start identity, remotely selected port and random
password are stored in a mode-0700/0600 Tuiminal state directory on the remote host.
Startup is serialized by a stale-lock-recovering directory and delivers a proposed
password plus the excluded local port over SSH stdin; reconnect validates the process
identity and reads the existing registration over SSH. An unhealthy registration is
invalidated and retried once. A server created solely for a temporary resume-list
query is retired when that query finishes, while a reused server is only detached.
Application shutdown
stops only the TUI, observer and tunnel, leaving the server and active turn running;
explicit pane close interrupts only the selected root turn, then disconnects. Distinct
local and remote ports let an alias that resolves to the Tuiminal host avoid its own forward. Remote v2
launches also require the local TUI and remote server to report the same OpenCode version;
an incompatible pair opens the shared compatibility modal before the TUI can request a
route from the wrong API contract. Its guide opens local and SSH terminals with
`opencode upgrade` and the official installer, revalidates both binaries, then retries
the exact original project or resumed session only after their versions match.

Tuiminal observes OpenCode's public HTTP and SSE surfaces. The event stream
provides session identity, title, state, permission waits, and structured activity;
bounded session, message, status, and per-message diff requests hydrate each observed
root conversation. Input and approvals remain in the official TUI. Reasoning part text is
not displayed, while public user prompts, attachments, model identity, final responses,
tool activity, and file changes feed the same provider-neutral history model used by
the Terminal UI. The observer never scrapes rendered terminal output.
Question, permission and form requests remain pending by ID through concurrent
activity. Their reply, rejection or cancellation releases only the matching request;
completion, interruption or session failure clears the remaining waits. Both legacy
question events and the current [form events](https://opencode.ai/docs/api) use this
lifecycle, including when the selected conversation is already visible.

One OpenCode PTY receives one Agents row. OpenCode v2 is launched with a process-local
CLI override that hides its session tab rail and keeps terminal-title signaling enabled;
this does not change the user's global OpenCode settings. If the TUI opens another root
session internally, the same row follows
the title, state, activity, notification, and message history of the currently visible
session. Root-session observation and hydration remain isolated by session ID, bounded
to 24 sessions and four concurrent hydrations, while child/subagent sessions never
become sidebar rows. A unique exact OSC title match follows visible session changes
without reading the rendered screen. Deletion or terminal shutdown removes the matching
in-memory observation.

The Master Key resume list is loaded from official CLI JSON output, with the
public server API as a fallback and message hydration for the latest response. Remote
v2 recents use `opencode api GET /api/session` with a bounded root-session query and
no project or directory filter: `opencode session list` is scoped to the current
project, so running it from `/` cannot discover conversations in other projects. CLI summary
listing and compatibility preflight start concurrently. Summaries are published as soon as
the JSON list arrives, while only newly discovered sessions are hydrated in bounded parallel
batches; a cached roster does not wait for a temporary server. Entries
retain OpenCode as their provider plus their exact local or SSH source, directory, and
session ID. Selecting one starts the negotiated official TUI with `--session`; it never falls
back to Codex or to the other machine. A successful completed prompt is eligible for
automatic project sync only after public hydration confirms completion. Active,
failed, interrupted, and permission-pending sessions do not trigger it.

Master Key then `[S]` opens an in-memory history of messages sent by the user in
the selected thread. The relay combines text inputs on the public outbound requests
`turn/start`, `turn/steer`, and `thread/queue/add` with earlier `userMessage` items
from public `thread/resume`, `thread/read`, `thread/turns/list`, and
`thread/items/list` responses. After resuming or forking a thread, the relay pages
`thread/turns/list` with full items until `nextCursor` is empty. Opening another
thread replaces the table, while paginated history merges by stable item or client
ID. A new outbound message is linked to the `turn.id` returned by `turn/start`
even if the response omits the repeated `userMessage`, allowing public item,
diff, status, and duration events to update the open detail live. It does not
scrape the terminal transcript or expose private reasoning content.
For each turn it also collects public final and commentary `agentMessage` items,
`reasoning.summary` values, plans, activities, file changes, and the exact
`turn/diff/updated` patch. The table shows the newest message first and orders columns as
elapsed time, status, message, image, audio, skill, and model. Status is the turn
duration plus `✓` for completion, `×` for failure or interruption, or `…` while
queued or running. Image, audio, and skill use `✓` presence indicators. Model
configuration appears as `gpt-6-sol · medium · fast`; messages without per-turn
telemetry fall back to the selected thread's current configuration and use `—`
only when neither source is available. The table supports mouse or wrapping
keyboard selection, and `[Enter]` opens a turn detail in the lower half of the
terminal column, leaving the other half for the PTY. The overview exposes
`MENSAGEM [M]`, `RESPOSTA FINAL [R]`, `ATIVIDADE [A]`, and `ALTERAÇÕES [D]`;
the bracketed keys open full scrollable sections. The response section includes
only public text and explicitly explains that internal private reasoning is not
displayed. The overview fills the expanded region with theme-aware cards. The
change section separates that turn's patch into file blocks with visible paths,
change kinds, local statistics, and native diff views with syntax highlighting,
line-number gutters, and semantic addition/removal backgrounds;
partial patches without unified hunks use a colored line fallback. `[Esc]` unwinds
section, overview, table, and terminal focus. It retains the complete sanitized
user-message history in memory, limits each entry to 4,000 code points, and clears
on restart or close until the thread is hydrated again. Screen-observed native,
tmux, and external agents do not offer this structured history.

The Codex TUI's hidden `thread_title` requests remain fully forwarded but do not
select a visible conversation. Their request responses and subsequent thread events
cannot replace its task title, history, activity or hydration. Identification uses
the public `threadSource` classification and correlated thread IDs, never prompt text;
user-created ephemeral threads remain observable.

For integrated Codex sessions, `turn/completed` determines completion and public
item events determine visible activity. A correlated successful `turn/start` response
with an `inProgress` turn also starts activity when `turn/started` is absent; duplicate
start evidence cannot reset an active turn or its pending approvals. State is scoped
to the selected thread and turn; late item events cannot reopen a completed turn.
A later public `thread/status/changed` transition to active resumes working or blocked
state even when turn-start evidence is absent. Live activity for a different turn
in the selected thread can also resume work after completion. Events from turns
already completed or superseded remain ignored.
Approval requests, blocking user-input requests and MCP elicitations stay blocked until resolved, with concurrent
requests tracked independently. Nonblocking questions do not pause activity; their
pending-input flag drives the sidebar pulse independently of work state and visibility.
Nonblocking RPC requests resolve through their response or `serverRequest/resolved`.
The Codex `request_user_input_async` tool instead emits `agentMessage` items with
`delivery: "async"` and a `questions` array. Track each item/question index through
`item/started` and `item/completed` without duplicating it. Structured
`send_user_message_question_reply` input resolves only its matching question IDs,
after server acceptance or a public user-message echo; rejected submissions stay pending.
Unrelated activity leaves unanswered questions pending until the current turn ends.
An accepted new ordinary user prompt clears the questions it supersedes. Selecting
a different conversation clears the old pending questions. Both
approval and user-input waiting flags are restored on resume. Explicit thread idle
clears stale working state without claiming success or acknowledging unseen completion.
Claude uses its public `Stop` hook and never
treats silence or a permission event as completion. For OpenCode, public session,
message, tool, permission, question, and status events provide the corresponding state,
followed by bounded hydration. Selecting a session also refreshes its public status.
Live events take precedence over a status read started earlier. A recognized idle
snapshot confirms a settled execution and makes subsequent active snapshots eligible
to report new work. Silence does not complete a task for any provider.
Starting, resuming, or forking a thread hydrates its task title from the returned
public thread name, using the earliest available user message while unnamed;
later `thread/name/updated` events replace it. Resume also
rehydrates the public message history plus active/completed/failed and
waiting-for-approval state before live events continue. When automatic project sync is
enabled, a successfully completed turn found during that hydration schedules one
coalesced catch-up sync. Active, failed, interrupted or approval-pending hydration does
not sync and does not create a new incremental-sync cursor.
Unseen completion persists until viewed or a later turn starts. Native and tmux
agents without an authoritative integration continue to use the bounded screen
observation rules above.

A result is seen when its pane is visible in the active Terminal tool, with no
Terminal dialog or Master Key menu open. Both visible split panes count; a hidden
maximized sibling does not. Opening a different tool or global settings does not
acknowledge completion. New work resets the completion cycle. An agent that returns
to a shell leaves that shell available under Terminals. A clean exit from an integrated
agent closes its terminal and leaves any provider-managed persistent turn running.
Unexpected exits retain the process marker and output for recovery or inspection.

## Task titles

Task titles are optional display metadata, separate from process names and activity.
Tuiminal reads the title published through OSC 0/2 by a process already recognized
as an agent. It does not generate summaries or extract arbitrary transcript text.
Depending on the CLI, the title describes a conversation, a named session, the
current prompt, or the current public activity summary, rather than always a new
title for each prompt.

Integrated Codex, Claude Code and OpenCode sessions use the first nonempty user
message as a temporary sidebar task title until the provider publishes a name.
Codex and OpenCode also use their public message history for unnamed resumed
conversations; older history pages can supply an earlier prompt. Generated or
manually assigned provider titles take precedence over later messages.
Integrated Codex uses only the public thread name and the first prompt as its
fallback; OSC 0/2 terminal titles do not affect its sidebar task title. Resuming
the same thread preserves its known name and first prompt when metadata omits the
name; switching threads clears that context. Public `thread/read` and `thread/list`
responses from the TUI and recent-thread queries supply the selected thread's name.
Until a live rename is observed, a coalesced `thread/read` without turns also refreshes
that name on user submissions and turn completion. Newer metadata can replace an
older metadata name; stale responses cannot overwrite newer snapshots or live renames.
Later prompts never replace a known conversation name. Fallbacks
use the same sanitization and 160-grapheme limit as published titles, remain
display-only, and stay scoped to the selected conversation. Screen-only agents
do not infer prompts from keystrokes or terminal output.

Resuming from Recent agents seeds the sidebar task title from the selected conversation's
sanitized title for every provider and origin, without waiting for a new title event.
State/activity updates retain it; subsequent provider title events replace or clear it.
Empty titles and provider-name placeholders do not create a task-title line. The seed
is display-only launch metadata and is never inserted into the command or sent as input.

| Agent | Title handling |
| --- | --- |
| Codex | Removes spinner and standalone status/app components; retains user-configured title context |
| Claude Code | Removes the status/spinner prefix from the published conversation/session title |
| OpenCode | Removes the `OC` prefix; its default application title clears the previous task |
| Qwen Code | Reads session names and removes status symbols; ignores the unnamed directory fallback |
| Pi | Reads the named session between the application and directory components |
| Gemini CLI | Reads the public dynamic activity subject when supplied; ignores static directory and status-only titles |
| Other recognized/configured agents | Accepts useful OSC titles with the same sanitization and common app-prefix handling, without requiring an activity profile |

Pi and Kimi executable/module identities are recognized alongside the existing
agent commands. Generic support includes tools such as Aider and Goose
**when they publish a useful title**; it does not imply every
version or configuration does so. Without a published title or an integrated
prompt fallback, the task-title line is omitted. Arbitrary title components cannot
be reliably separated into a task and project without a typed provider protocol.

Title observation shares the existing sampler and does not create another timer.
Titles observed while the terminal was still classified as a shell are ignored
until a new title arrives. Transient status-only updates retain the last useful
summary; an empty/default title, agent identity change or launch replacement
clears it. The value is bounded to 160 graphemes, sanitized and rendered as user
text without translation or shortcut styling. Updating only the title updates
the existing row without restarting the PTY, moving focus or marking a result seen.
Manual terminal names remain unchanged and are not used as task-title placeholders.

Mirrors read the exact pane's `pane_title` in the same bounded capture as its
screen, including the initial title of an already-running agent. tmux removes
control characters from that metadata field before framing it; Tuiminal sanitizes
it again before forwarding OSC to the observer. Title-only captures preserve
conversation text and screen position. No agent settings, hooks or session files
are read or changed.

Format references: [Codex title composition](https://github.com/openai/codex/blob/main/codex-rs/tui/src/chatwidget/status_surfaces.rs),
[Claude Code title control](https://code.claude.com/docs/en/env-vars),
[OpenCode titles](https://github.com/anomalyco/opencode/blob/dev/packages/tui/src/app.tsx),
[Qwen titles](https://github.com/QwenLM/qwen-code/blob/main/packages/cli/src/ui/utils/windowTitle.ts),
[Pi titles](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/src/modes/interactive/interactive-mode.ts),
and [Gemini dynamic titles](https://github.com/google-gemini/gemini-cli/blob/main/packages/cli/src/utils/windowTitle.ts).

## Lifecycle and limits

Observers belong to the exact PTY launch generation. Restart, close, failed spawn,
exit and workspace teardown release their native resources. Late process snapshots
cannot attach an old observation to a new launch. Status updates preserve terminal
refs, siblings, native focus and process handles. Failed process inspection keeps
the previous identity and retries; screen observation continues. An unavailable
observer can still use title signals, otherwise its activity is unknown.

Every launch starts with only a bounded replay/title observer. The native shadow
terminal is allocated lazily after process inspection recognizes an agent, and its
queued output is applied in batches before screen classification. Repeated scans
reuse the last signal until output or title revision changes; timing-based idle and
unknown transitions still advance on their normal polling cadence. When the agent
ends, the shadow terminal is released while later bytes remain eligible for a new
agent identity. The visible terminal always receives output immediately.

Activity observation does not authorize process control. Integrated connection
recovery separately watches explicit transport failures and recognized connection
controls, as described in [Terminal](terminal.md#native-and-tmux-sessions). Unsupported UI
versions, localized agent controls, small/wrapped screens, opaque wrappers, remote
sessions and very short turns can be missed. Windows cannot distinguish a
background agent using CIM alone. Unrecognized CLIs require an additional command
identity, and that registration does not grant a state profile. No inference from
CPU load, generic PTY output volume or elapsed silence is treated as completion.
The optional [Live Diff companion](terminal.md#live-diff-companion) reads Git
worktree state independently. It neither identifies an agent nor changes these
activity transitions, and its file changes are not attributed to the agent.

Regression sources cover foreground identity, runtime wrappers, expanded live
controls and title signals, background notification navigation, current versus
historical prompts, approval priority, split OSC sequences, unread completion,
viewer/redraw stabilization, hidden sections, inactive tools, native screen
erasure, observer disposal, task-title parsing/lifecycle, tmux title transport,
and stale process snapshots. Run focused coverage while implementing agent
detection changes and include it in the complete repository validation gate.
