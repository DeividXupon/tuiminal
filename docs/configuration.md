# YAML configuration

Tuiminal loads shortcuts and theme overrides at startup. The first interactive
launch creates any missing configuration files, including tools that are not
installed yet. This first-run initialization also covers installation methods
that cannot create files in the eventual user's home directory.

## Location and precedence

The main file is selected in this order:

1. `tuiminal --config /path/to/config.yml`.
2. The `TUIMINAL_CONFIG` environment variable.
3. `$XDG_CONFIG_HOME/tuiminal/config.yml`, or
   `~/.config/tuiminal/config.yml` when `XDG_CONFIG_HOME` is unset.

The five tool files always live beside the selected main file:

```text
config.yml       global shortcuts and theme
http.yml         HTTP shortcuts
git.yml         Git shortcuts
database.yml    Database shortcuts
runner.yml      Runner shortcuts
terminal.yml    Term Agents shortcuts and Master Key
```

The five tool filenames are reserved, including case variants such as `HTTP.yml`.
The main file must use a different name, such as `config.yml` or `personal.yml`;
Tuiminal rejects a conflicting selection before creating or updating files.

Existing JSON preferences, connections, saved projects and session data retain
their existing locations. Choosing a main YAML file changes only this YAML set.
Restart Tuiminal after editing it. `--version` does not load or create user
configuration.

## Global shortcuts

Global bindings use stable action names in `config.yml`:

```yaml
shortcuts:
  workspace:
    database: [Alt+1]
    git: [Alt+2]
    runner: [Alt+3]
    http: [Alt+4]
    terminal: [Alt+5]
    settings: [","]
    quit: [q]
    escape: [Esc]
    interrupt: [Ctrl+c]
  common:
    focusSearch: ["/"]
    openActions: ["?"]
    previousTab: [a]
    nextTab: [f]
    previousNestedTab: [z]
    nextNestedTab: [v]
    choosePane: [m]
    moveUp: [Up, k]
    moveDown: [Down, j]
    moveLeft: [Left, h]
    moveRight: [Right, l]
    save: [Ctrl+s]
    toggleMaximize: [F10]
    previousPage: [PageUp]
    nextPage: [PageDown]
```

The `common` actions have one binding across all tools. `focusSearch` focuses
search, `openActions` opens the action/shortcut palette, and `choosePane` opens
the pane selector. `previousTab`/`nextTab` move through the primary strip;
`previousNestedTab`/`nextNestedTab` move through its nested strip. Each directional
action accepts both its arrow and its Vim motion letter by default. `previousPage`
and `nextPage` navigate pages, `save` saves the active document or configuration,
and `toggleMaximize` expands or restores its panel.

Configure these only here; tool files cannot override them. They act only where
the corresponding control exists and owns focus. Vim letters remain ordinary
text in inputs and editors; PTYs keep their original input. The same keys retain
unrelated tool actions, such as Git's `[A]` stage action, HTTP's `[/]` URL field,
and Database's `[Ctrl+S]` review/apply workflow. Changing a shared binding updates
its hints everywhere.

A binding accepts a single key, a list of alternatives, or `null`/`[]` to disable
it. For example, `settings: F6` opens settings with `[F6]`; `quit: null` disables
the ordinary quit shortcut. Escape and interrupt retain the active tool's rules:
closing an inner dialog or releasing editor focus does not also exit the app.
In Term Agents, the Master Key releases terminal input before application
navigation/settings/quit bindings become active. PTYs continue receiving their
ordinary input and interrupts.

Key names are case-insensitive. Use combinations such as `Ctrl+s`, `Alt+4`,
`Shift+m`, `F6`, `Enter`, `Esc`, `Tab`, `Up`, `Down`, `Left`, and `Right`.
`Option` and `Meta` are aliases for `Alt`; arrow glyphs are accepted too.
Quote YAML punctuation, such as `","`, `"?"`, `"["`, and `"#"`.

## Tool contexts

Tool files group bindings by their keyboard owner. Every entry uses a stable,
case-sensitive English action name in `camelCase`; the value selects its physical
keys. The generated files list tool-specific actions and their defaults; shared
actions live only in `config.yml`. For
example, these Terminal bindings move provider selection and cancellation to
function keys:

```yaml
# terminal.yml
shortcuts:
  provider-picker:
    selectProvider: F6
    cancel: F7
  actions:
    newTerminal: F8
masterKey: Ctrl+B
```

The provider picker now uses `[F6]` to select and `[F7]` to close; after the
Master Key, `[F8]` opens a terminal. Hints follow the configured keys. Mouse
controls remain available when a keyboard binding is disabled.

Git uses one `workspace.toggleCompare` action for both Diffs → Compare and
Compare → Diffs. Its header, footer and action-palette hint follow that same
binding. Escape has a separate return action, and dialogs retain their own close
bindings. These partial examples change the toggle, refresh and shared search keys:

```yaml
# config.yml
shortcuts:
  common:
    focusSearch: [F8]
```

```yaml
# git.yml
shortcuts:
  workspace:
    showDiffs: ["1"]
    showPullRequests: ["2"]
    showIssues: ["3"]
    showInbox: ["4"]
    toggleCompare: [F6]
  diffs:
    refresh: [F7]
  compare:
    pickBaseBranch: [b]
    pickComparedBranch: [t]
    returnToDiffs: [Esc]
```

An action's name stays unchanged when its shortcut changes. Related navigation
alternatives can belong to one action, such as `moveUp: [Up, k]`. The named
contexts separate different functions of a shared key, including Git history,
partial staging, command input and the action palette.

Contexts preserve the existing focus hierarchy. A key may be reused by a modal
and the screen below it because the modal owns input while open. Text fields
retain literal typing, and terminal input remains owned by the PTY until the
Master Key is active. Two actions that are simultaneously eligible in the same
context cannot share a physical key. To swap two keys, change both entries;
changing only one to another action's current binding is a conflict.
Shared keys are also checked against global workspace shortcuts and the built-in
local bindings of every participating context. Choose unused keys for shared
actions; moving a conflicting local key in a tool file does not bypass this check.

`terminal.yml` also accepts `masterKey`: `Ctrl+B`, `Ctrl+A`, `Ctrl+Space`,
`Ctrl+F`, `Ctrl+G`, `Ctrl+N`, `Ctrl+P`, or `Ctrl+T`. Its default `null` inherits
the saved settings preference. An explicit YAML value applies at each startup.

## Themes

Select a built-in palette and override only the desired semantic colors:

```yaml
# config.yml
theme:
  palette: nord
  mode: dark
  colors:
    canvas: "#101820"
    panel: "#16232F"
    focus: "#80D8FF"
    success: "#82C995"
```

Available palettes are `prime`, `midnight`, `nord`, `gruvbox`, `dracula`,
`catppuccin`, `tokyo-night`, and `galaxy`; modes are `dark` and `light`.
`palette: null` and `mode: null` inherit `settings.json`. Colors must be
six-digit hexadecimal strings, with `#` quoted for YAML. Color names are the
semantic fields of the [palette contract](../packages/core/src/settings/theme-types.ts),
including surface, text, tool, status, selection, and diff colors. Unspecified
colors come from the chosen base palette. The wordmark and keyboard-hint brand
colors retain their shared UI rules.

The settings screen can change the current base palette or mode during a
session; explicit YAML values apply again on the next startup. YAML color
overrides remain applied over the current base. Existing settings preferences
are not rewritten merely by loading a YAML theme.

## Updates and invalid files

Updates fill in missing options and bindings while preserving customized values,
disabled bindings, comments, and unrelated formatting when no update is needed.
New tools receive their own default file. Files are validated with the effective
new defaults before being updated, so an added binding cannot silently replace
a customized key.

Invalid YAML, duplicate mapping keys, unknown options, invalid color/key values,
and actual same-context conflicts produce a startup warning with the filename
and problem. The affected file uses defaults for that launch and remains
unchanged. Correct the file and restart; only then can automatic additions be
saved. Tuiminal never resolves a conflict by changing your customized binding.

### Migrating key-based files

Existing tool files using entries such as `c: [F6]`, `Ctrl+S: F8`, or `Esc: null`
are converted automatically to named actions at startup. Migration happens before
new defaults are added, preserving custom values, disabled bindings and comments.
The complete result is validated before a single atomic write; the next startup
does not rewrite an already complete file.

Equivalent old alternatives are combined using their effective previous values
before shared ownership is applied. For example, `Up: F6` plus `k: null` records
an upward-navigation customization of F6; if `k` was omitted, its old default
remains an alternative. A customized shared action then follows the global
migration rules below. When one old key controlled different functions in
mutually exclusive contexts, its value is copied to the corresponding named
actions.

Git's old `workspace.c` and `compare.c` converge on `workspace.toggleCompare`.
A single customization, including a disabled binding, wins over the other entry's
unchanged default. Matching customizations become one entry. Different custom
bindings are ambiguous: Tuiminal warns, uses defaults for that file and leaves
its contents unchanged until the user chooses the intended `toggleCompare` value.
The former `diffs."/"` entry is recognized as shared action-palette search.

Shared bindings from older tool files are removed when they match their old
defaults or the selected global binding, preserving their comments and aliases.
If a customized local binding differs from the global value, a startup warning
points to `shortcuts.common.<action>` in the main file. The global binding applies,
other local shortcuts remain active, and the original tool file stays unchanged
so the customization can be reviewed. Update the global action and remove the old
local entry to complete that migration. Disabled shared bindings follow this same
rule; disable them once in the main file to apply everywhere.

When an old action combines navigation with another operation, migration keeps
its local keys and moves only the directional defaults to their shared owners.
For example, Git's `openPreview: [Enter, Right, l]` becomes `openPreview: [Enter]`;
rightward navigation follows `common.moveRight`. Additional custom keys and
disabled local actions are retained. In HTTP's source picker, the former `[L]`
Local shortcut moves to `[Ctrl+L]` so `[L]` can follow rightward navigation;
customized bindings for that action remain unchanged.

Old and named entries may coexist while editing when they configure different
actions. Explicit old and named entries targeting the same action are rejected as
duplicates, even when their values match. Obsolete entries that never controlled
an action are removed only when unchanged or disabled; a customized obsolete
entry requires correction instead of silently losing its value. All migration
errors retain the original file and identify the problem in the startup warning.

## Extending shortcuts

YAML shortcuts live in core's contextual action registry. Define the semantic
action name, default physical keys, internal dispatch key and historical mappings
in its owning context. Physical key normalization must never transform action
names. Hook and native `onKeyDown` handlers use the same compiled bindings; hints
reference the action and its owning context, including actions displayed inside a
different panel's palette. Bind `withShortcutContext` to explicit stable renderable
IDs (or bounded ID prefixes), never component names; native input ownership must
survive bundling. Verify customized keys, disabled defaults, literal typing and a
simultaneously mounted sibling panel.
