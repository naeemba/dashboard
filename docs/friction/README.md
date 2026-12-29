# Friction

What got in the agents' way, kept so the app can be improved. Agents rarely
complain on their own: a sweep of one week (2026-12-03) found 88 report sends,
47 card read-backs and 33 refusals, and not one agent said a word about any of
them. So the app records what it already sees, and agents report what it
cannot.

## What it does

- **The app records its own refusals and failures**, one JSON line each, in
  `friction.log` in the app's data folder (2 files of 1 MB). Each is written
  where it is decided, through one function, `recordFriction`, and never by the
  agent:
  - every guard refusal (`heavy-run`, `job-wait`, `board`, `shared-tooling`,
    `running-app`, `package-manager`, `worktree`), in the hook's own process,
    worded as the agent read it, with the call it refused, once: the
    `board guard --jobs` entry runs beside the plain one, which refuses the
    same calls first, so it writes only `heavy-run`, `job-wait` and `shared-tooling`,
    the guards only it runs; but a lone run
    the guard registered and the queue refused, which main records once, as
    `job-refused`, and says so in its reply (`recorded`); an app not reached
    is still the guard's to record;
  - a `job run` the queue refused (`job-refused`), and a job the app failed
    rather than its command (`job-failed`: never started, stopped at the
    ceiling, lost with the pane host; a failing exit code is the run's own
    answer and is not friction);
  - a kill in an agent's scope for memory (`memory-kill`), naming the process
    killed: its pid, name, size and command line (docs/processes);
  - a queued start that did not start (`start-failed`): a ship, a review, a
    `pane start`. A review no longer needed is left out (`needless`): one
    already running, or an agent still at work that the review starts after.
- **A refusal is a warning, something that stopped the work an error**
  (`eventLevel`).
- **Agents say what the app cannot see**: `dashboard feedback [--level
  info|warn|error] "<text>"`, or the `feedback` MCP tool. info is a suggestion
  or a wish, warn something confusing or a refusal believed wrong and worked
  around, error something broken that stopped the work. Every session's system
  prompt says when to use it, and that it is not for progress notes.
- **Every entry says where it happened**: the project, pane, folder and Claude
  session from the call's environment, and the card, its title and branch from
  the app's worktree records (`worktrees.json`) when the folder is in a card's
  worktree, the card's project winning over the folder the call ran in.
- **`dashboard feedback list`** prints the newest 50 entries (`--limit` for
  more), with counts per level and kind over every entry the filters match,
  filtered by `--since` (a bare date is local midnight), `--level`, `--kind`
  and `--project`, for a research card. The log holds megabytes, more than a
  tool result may carry. Each entry prints its id and where it stands;
  `--new` keeps only the new ones.
- **Triage is kept beside the log, never in it**: `friction-triage.json` in the
  same folder, keyed by an entry's id. The id is a hash of the entry's kind and
  its call, or its words when it has none, so every repeat of an entry shares
  it: 33 refusals of `pnpm check` are one id, linked or ticked once, and the
  34th is already triaged. An entry is **new** until it is linked to a card or
  ticked **handled**; a linked one counts as handled once its card is finished.
  An entry that happens again after the moment it was handled (its tick, or
  its card's last change once finished, the later) makes its group new again:
  the fix did not hold. A link replaces a tick: the group ticked, seen again
  and then linked reads linked.
  `dashboard feedback link <entry>... <card id> [--project <name>]` links each
  to a card on the board of the folder you are in (its checkout's, from a
  worktree), `feedback handled <entry>...` ticks each, so triage of a long
  list is one call; an id not in the log changes none. Both are MCP tools too.

### On screen

The manager's Feedback section. It shows only new entries until T walks the
triage filter on (linked, handled, all). The header counts the rows shown per level,
each with its icon in the level's colour (info blue, warn yellow, error red,
from the theme, so Catppuccin and the default both read), and shows the filters
in force as chips, each with its value and the key that walks it, tinted and
ringed in blue while it narrows the list. Entries are grouped by day, newest first; a row spans the
section, its title kept to a reading width of 110 characters. A row is the level's icon,
a title line (the agent's words whole, or what refused and the call it
refused), then the project, the card or worktree and how long ago, dimmed.
Agent feedback sits on a raised surface with a bar in its level's colour, the
app's own events on the page, each tagged `agent` or the event's kind
(`heavy-run`, `memory-kill`). Text wraps; nothing
is cut to one line. Repeats of an entry are one row at the newest one's time,
`×33` under it, beside its card's title and column (`Fix the guard · Doing`)
and `handled`, or in red `seen again after handled ×2` when it came back
after. After the level counts, the header counts the rows new, linked
and handled under the other filters.

The arrows walk the rows, Enter (or a click) opens a row whole: why, the call,
the kind, project, card, branch, folder, pane, session and time, on the local
clock, its id and how often it was seen. On a linked row Enter opens its card
on its board instead. C links the row to a card: a search over every open
board's cards (finished and cancelled ones once something is typed), then a row
per board to make a new card in its Backlog from the entry, the entry's own
project first; the new card's description says what the entry said. H ticks
the row handled, or takes the tick off; on a row its finished card handles it
says so instead, since no tick taken off would bring it back. T, L, K and P (or a click on a chip)
walk the triage, level, kind and project filters through each value and back
to all; Escape turns them off, back to only the new. The files are read each
time you arrive, and again while you are there whenever one changes, or a
board does (a linked card finished): main watches its data folder for
them, since the hook and the command write them from other processes.

An agent in the sandbox cannot write the log, so its `feedback` is written by the app, under the
session its [line](../command/README.md#from-the-sandbox) is for.

## Files

- `src/shared/friction/friction-entry.ts`: an entry, its levels and kinds, the
  level of an app event, a line read back.
- `src/shared/friction/friction-list.ts`: what a filter keeps, the counts, the
  days, a row's title, second line and detail, its triage words (the same on
  screen and in `feedback list`), what `--new` keeps, and `feedback list`'s
  text. Tested beside it.
- `src/main/friction/friction-log.ts`: the file — `recordFriction`, the one
  writer, which names the card from the worktree records, `readFriction`, and
  a pane call's context. Tested beside it.
- `src/main/friction/feedback-cli.ts`, `feedback-program.ts`: the `feedback`
  command, and the prompt line every session gets. Tested beside it.
- `src/main/friction/feedback-triage.ts`: `feedback link` and `feedback
  handled`, their refusals and the worktree's checkout board, behind ports.
  Tested beside it.
- `src/shared/friction/friction-triage.ts`: an entry's id, its group, its
  triage state, and the triage file read back and changed. Tested beside it.
- `src/renderer/manager/friction-card.ts`: the link picker's rows and a card
  made from an entry. Tested beside it.
- `src/main/friction/friction-triage-store.ts`: the triage file, its one
  writer `changeTriage` for the app and the command, and each linked card's
  title and column read off its board. Tested beside it.
- `src/main/friction/friction-ipc.ts`: `friction:read` and `friction:triage`
  for the screen, `friction:link` and `friction:tick`, and `friction:change`
  from a watch on the data folder, for either file.
- `src/renderer/manager/feedback-view.ts`: the Feedback section; its styles in
  `feedback-queues.css`.
- The writers' call sites, each owned by its feature: `guardRefusal` and
  `recordRefusal` in `workflow/guard-program.ts`, `recordRefusal` and `finish`
  in `actions/job/job-queue.ts`, `recordFailedStart` in
  `actions/pane/queue.ts`, the memory sweep's `killed` in `core.ts`.

## Acceptance scenarios

- A worker runs `pnpm check` in its Bash: the guard refuses it and the
  Feedback section shows, under Today, a yellow `heavy-run` row `Heavy-run guard
  refused: pnpm check`, then `dashboard · <card title> · 1 minute ago`.
- A worker runs `node "$DASHBOARD_COMMAND" feedback --level warn "board move
  refused a card I had just shipped"`: a raised `agent` row with a yellow bar,
  its words whole, its card named.
- Press L twice: only the warnings. P: only one project's. Escape: all again.
- `dashboard feedback list --since 2026-12-01 --level error` prints the count
  line, then the newest 50 errors since local midnight on 1 December, each
  with its id, triage, call and text.
- 33 `pnpm check` refusals are one row, `×33`. C, type `guard`, Enter: the row
  leaves the new list, and T shows it linked, `Guard reads wrappers ·
  Doing`. The card moves to Done: T twice shows it under handled.
- `dashboard feedback list --new` prints only the entries nobody has linked or
  ticked; `feedback handled <id>` and the next `--new` leaves that one out.

## Open questions

- Two processes rotating the file at once can drop the older file early; a
  lock if that is ever seen. The same for the triage file: a tick in the app
  and a link from the command in the same instant can lose one.
- A Done card's moment is its last change, so a comment on it after the move
  moves the moment later; a card with no time on it is handled for good.
