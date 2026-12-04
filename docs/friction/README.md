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
  - every guard refusal (`heavy-run`, `board`, `shared-tooling`,
    `running-app`, `package-manager`, `worktree`), in the hook's own process,
    worded as the agent read it, with the call it refused, once: the
    `board guard --jobs` entry runs beside the plain one, which refuses the
    same calls first, so it writes only `heavy-run` and `shared-tooling`,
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
    already running, an agent still at work, a worktree gone.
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
  tool result may carry.

### On screen

The manager's Feedback section. The header counts the entries shown per level,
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
is cut to one line.

The arrows walk the rows, Enter (or a click) opens a row whole: why, the call,
the kind, project, card, branch, folder, pane, session and time, on the local
clock. L, K and P (or a click on a chip) walk the level, kind and project
filters through each value and back to all; Escape
shows every entry again. The file is read each time you arrive, and again while
you are there whenever it changes: main watches its data folder for it, since
the hook and the command write it from other processes.

## Files

- `src/shared/friction/friction-entry.ts`: an entry, its levels and kinds, the
  level of an app event, a line read back.
- `src/shared/friction/friction-list.ts`: what a filter keeps, the counts, the
  days, a row's title, second line and detail, and `feedback list`'s text.
  Tested beside it.
- `src/main/friction/friction-log.ts`: the file — `recordFriction`, the one
  writer, which names the card from the worktree records, `readFriction`, and
  a pane call's context. Tested beside it.
- `src/main/friction/feedback-cli.ts`, `feedback-program.ts`: the `feedback`
  command, and the prompt line every session gets. Tested beside it.
- `src/main/friction/friction-ipc.ts`: `friction:read` for the screen, and
  `friction:change` from a watch on the data folder.
- `src/renderer/manager/feedback-view.ts`: the Feedback section; its styles in
  `feedback-queues.css`.
- The writers' call sites, each owned by its feature: `guardRefusal` and
  `recordRefusal` in `workflow/guard-program.ts`, `recordRefusal` and `finish`
  in `actions/job/job-queue.ts`, `recordFailedStart` in
  `actions/pane/queue.ts`, the memory sweep's `killed` in `main.ts`.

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
  with its call and text.

## Open questions

- Two processes rotating the file at once can drop the older file early; a
  lock if that is ever seen.
