# Git Issues interface

Specification for the `[3] Issues` workspace, based on gh-dash and adapted to
Tuiminal's focus, safety, and responsive layout rules.

## Anatomy

```text
LOCAL · …/project           │ GITHUB · @viewer
[1] [C] DIFFS               │ [2] PR  [3] ISSUES  [4] INBOX
│ ISSUES [?] Actions                          github.com · @viewer         │
│ [A←] My Issues 12 [F→]                                                   │
│ [/] is:open author:@me       ALL PROJECTS · 20/42 · UPDATED              │
├───────────────────────────────┬──────────────────────────────────────────┤
│ ▶ ◆ owner/api #318 Title 6 ♥4 │ owner/api #318 · Title                   │
│     @author · → @ana · bug    │ [OVERVIEW] [ACTIVITY]                    │
│   ◆ owner/web #204 Other 3 ♥8 │ [O] Open [Y] # [Shift+Y] URL             │
│     @rui · → @viewer · a11y   │ description, metadata, or comments       │
└───────────────────────────────┴──────────────────────────────────────────┘
```

Sections are horizontal, without a permanent repository sidebar. The query stays
visible. Two-line rows preserve density while showing authors, assignees, and labels.
Section tabs alternate subtle theme backgrounds; the active tab keeps its stronger highlight.
New profiles start with `My Issues`, `All`, `Open`, and `Closed`. The three state
filters select all non-archived, open, or closed issues within the current scope.
Preset titles stay in English across UI languages; users may name custom selectors.

Search shares PR handling of quoted phrases: literals do not supply account/repository
filters. Unclosed quotes produce translated guidance before submission, keeping the
text editable and focused in the same modal for both `[Enter]` and `[Ctrl+S]`.

Rows reuse formatting while data, width, columns, and language remain unchanged.
Selection and palette changes do not repeat date conversion and truncation for the
whole list; colors and click handlers remain current.

In framed mode, title, controls, query, and panels are adjacent on one continuous
panel-colored surface. The single-row title strip has no surrounding border.
Section navigation and creation share one row when all
translated labels fit; narrower framed screens stack them without spacer rows.
Compact mode retains its existing four-row header and canvas background.

## Responsive layouts

- Wide (`≥118 × 22`): side-by-side list and preview.
- Medium (`≥76 × 20`): stacked list and preview.
- Narrow: one pane; `[L/→/Enter]` opens preview, `[H/←/Esc]` returns.
- `defaults.preview` in `git-issues.yaml` controls visibility, order, and proportions
  using the [shared PR preview options](./git-pr-interface.md#5-responsive-contract).

## Focus, layers, and states

A one-row horizontal rule separates the title from Git navigation in both layouts.
The `[?] Actions` button is immediately beside the screen title. There is no
navigation footer or vertical outer padding. Manual load-more commands, including
`[N]` and palette entries, are removed. List pagination remains automatic; the
focused Activity preview loads more comments at its final comment or scroll end,
once per cursor while at the end. Leaving and returning to the end permits a retry.

- List: `[J/K]`, arrows, `[Home]`, and `[End]`. `[M]` chooses the list or preview box.
- Sections: `[A←]`/`[F→]`; `[/]` edits the active query. Creation, editing, ordering,
  and repository selection belong to Git configuration opened through `[,]`.
- `[O]` opens the selected Issue using the Git-wide browser choice in
  [Git configuration](./git-pr-interface.md); the Browser context row selects the system
  browser, Browsh, Carbonyl, or terminal-browser.
- Preview: `[Z←]`/`[V→]` switches tabs. In Overview, `[J/K]` scrolls and `[E]`
  expands/collapses the description. In Activity, `[J/K]` selects comments,
  `[E]` reacts, and `[Enter]` replies to the selection. Selection stays visible as it
  moves beyond the viewport. PR and Inbox reuse this comment layout and reply grouping.
- `[Shift+E]` reacts to the issue. The picker maps `[1]`–`[5]` to 👍 ❤️ 🎉 😄 👀,
  shows counts and existing reactions. A comment with any reaction uses the
  contextual new-reaction label (`[E] Nova reação` in Portuguese).
- `[?]` opens the shared Git action palette with or without a selected issue: every
  action tagged by block, GitHub writes first while the list is focused, reasons for
  disabled rows, no pure navigation rows (`[J/K]`, `[A←]`/`[F→]`, `[Z←]`/`[V→]`), write
  keys such as `[Shift+L]` running directly, and rows that switch Git tabs.
- Inputs own letters, numbers, and global shortcuts. `[Esc]` first unfocuses,
  then closes the modal; one event never crosses two layers.
- Open/closed state uses symbols and text; color is supplementary.
- The list state mark uses palette-aware green for open and red for closed, with
  the existing distinct glyphs and text preserved.
- Remote Markdown is sanitized terminal text: no HTML execution or image downloads.
- Loading, empty, missing authentication, incompatible `gh`, partial errors,
  insufficient permissions, and uncertain results are distinct states.
- Selection uses host + node ID; an issue removed from a section must not be
  silently replaced with another identity.

## Deliberate differences from gh-dash

- `[H/L]` controls focus; sections use `[A←]`/`[F→]`.
- Labels use `[Shift+L]`, avoiding conflict with preview navigation on `[L]`.
- Writes require `[Ctrl+S]` and revalidation; arbitrary commands and batch writes
  are not supported.
- Reactions reread and validate the exact node/URL before and after one mutation.
  Replies are flat comments with a validated link and author mention because the
  Issue Comments API has no threaded replies. Activity interprets the relationship,
  hides its technical marker, and indents each reply directly below its parent.
  Completed writes reload the selected details.
- Checkout never clones. It operates only in an eligible local clone under the same
  canonical, fail-closed PR guard; inspection errors or post-confirmation changes
  prevent dispatch.
- Diffs, PR, and Issues remain separate areas with independent state.
- Selecting the last row loads the next page inline. Automatic refresh covers every
  section and the loaded page depth without clearing the list. Queries have GitHub
  autocomplete.
- While Issues is active, the visible section and selected issue details are read
  every 30 seconds; activating a stale tab reads them promptly. `[R]` reads both
  immediately. This foreground cadence does not reset the configured full-section
  refresh interval. A failed background detail read keeps the usable preview.
- Initial/detail loading uses full-panel ASCII plasma and readable text, dissolving
  quickly when data arrives. Pagination and refresh stay inline.
- Missing, outdated, or unauthenticated `gh` shows guidance and a responsive mini
  terminal. `[C]` copies the command, and `[Enter]`/mouse focuses the shell. The user
  pastes and executes it; Tuiminal never injects commands. Version/authentication
  detection reloads Issues when ready. The PTY also receives emulator protocol
  responses, and `[Enter]` reopens an exited shell.
- Detail pagination releases its indicator on selection changes and dispatches once
  per event batch. Explicit refresh supersedes earlier pages and debounce. Responses
  and callbacks from an old selection cannot replace current state or repopulate
  caches after cancellation.

## Persistence, scope, and action safety

Issue creation opens from `[Ctrl+N]` or its mouse control even when the list is
empty. The form chooses an explicit `owner/repository` through the same searchable,
cancellable repository catalog picker as PR creation, plus title and Markdown body;
`[Ctrl+S]` checks the authenticated account and repository before one `gh api`
submission. Only a matching host, repository, issue path, and number confirms it.
Any error after dispatch is uncertain and requires a GitHub check before another
manual attempt. The draft remains in memory and no project file changes.

- Issue sections and the selected repository scope are global across projects.
  `$XDG_CONFIG_HOME/tuiminal/git-issues.yaml` uses atomic `0600` writes and falls
  back to `~/.config/tuiminal/git-issues.yaml` when `XDG_CONFIG_HOME` is unset.
  Repository selection and legacy migration follow the
  [PR persistence rules](./git-pr-interface.md#data-persistence-and-action-contracts).
  Every search requires `is:issue` and `archived:false`. An explicitly saved
  empty repository list means account scope.
- Writes include comments, assignment/unassignment, label deltas,
  `gh issue develop --checkout`, closing, and reopening. Prepare host, node ID,
  repository, number, state, `updatedAt`, and authentication generation; reauthenticate,
  reread, execute once, and reconcile. An uncertain result after dispatch does not
  authorize replaying the mutation. A connection failure during preflight rejects
  before dispatch; TCP resets and HTTP 5xx during the dispatched command leave the
  result uncertain unless a subsequent read confirms the requested effect. A failed
  reconciliation read also leaves the result uncertain. Never repeat the write.
  List and detail read failures show concise connection guidance instead of raw
  socket output, and background refresh retains the last usable data. Cancellation
  of a page or detail read superseded by an explicit refresh does not show an error;
  the retired page cannot replace the refreshed list. Timed and foreground refreshes
  wait while a page loads.
- Labels and assignees use complete details, not search summaries. Arguments and
  stdin are explicit. Checkout retains the shared clone/remote/clean-worktree guard
  and never creates a clone automatically.
- Session-owned LRU caches retain at most 64 section entries and 32 detail entries.
  Cancellation/disposal prevents late responses from repopulating them.

## Maintained verification

`bun run check` includes `tests/git-issues.test.ts`, `tests/git-issue-config.test.ts`,
`tests/git-issue-actions.test.ts`, `tests/git-reactions.test.ts`, and real renderer
coverage in `tests/tui/git-issues.test.tsx` and
`tests/tui/git-dashboard-cancellation.test.tsx`. Reads and mutations use fixtures/fake
`gh`, never the user's account. Fake `gh` covers network failures before dispatch,
during close, and during reconciliation, including read-only confirmation after a
connection recovers. Git's simulated tutorial also covers `[3] Issues`: sections,
list selection, overview, activity, creation, and triage. It uses fictional data
and inert controls; see the [tutorial contract](git-pr-interface.md#simulated-git-tutorial).
