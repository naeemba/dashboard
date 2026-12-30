# Records

The app's own records, in one SQLite file: what the app has to remember that is
no card, no setting and no note. Cards stay files in the project
(`docs/board`), and a card's file is the truth about the card.

It holds the open projects and their layout, the queue, the sessions, the
messages on their way to a session, the browser's tabs, the snoozes, the token counts, and
a table of events.

## What it does

- **One file**, `dashboard.sqlite`. The installed app keeps it in
  `~/.dashboard`; a copy of the app on a userData folder of its own (a demo, a
  screenshot run, a test) keeps it in that folder and never opens the other
  (records-decision-2). The file and its copies are readable by you alone.
- **Only the app opens it**, once, at launch, and holds its lock until the
  quit. The `dashboard` commands ask the app, as for everything else. A second
  process that tries is told `database is locked`.
- **Its layout is numbered.** `layout-steps.ts` lists the steps that make it, in
  order, and the file says how many it has had (`PRAGMA user_version`). A
  launch runs the ones it lacks in one transaction: all of them, or none.
- **A copy is kept before the layout changes**: `dashboard.sqlite.layout-<n>`
  beside the file, `<n>` the layout it was at. 3 are kept: that one, and the
  newest of the rest (records-decision-4). To go back, quit the app, delete `dashboard.sqlite` and
  any `dashboard.sqlite-wal` beside it, rename the copy to `dashboard.sqlite`
  and open the older app.
- **A file from a newer app is refused**, unread and unchanged: a box names the
  file and both layouts, and the app exits (records-decision-3). So does
  anything else that keeps the file from opening: a step that failed, a folder
  it may not write in, a file another process holds.
- **A damaged file is put aside**, never deleted: it becomes
  `dashboard.sqlite.broken` (`.2.broken` and on when that is taken), the app
  starts a new one, and the status bar and the log say where the old one is.
  If the new one cannot be made either, the box says where the old one is.
  The whole file is checked at each launch, 51 ms for 100 MB.

## State

The `state` table holds what a restart brings back. A row is a `kind`, a `name`
within it (a project's path, a log's path, or empty for a kind with one value)
and the value as JSON (records-decision-5). `keptState` in `state.ts` hands each
store its own kind, and the store checks what it reads: a value it cannot use
costs that value.

| Kind | What it holds | Written |
|---|---|---|
| `layout` | The open projects in order, each one's view, panes, names and file tabs | When it changes |
| `pane-queue` | The starts waiting for a slot | On every change |
| `main-conversations` | The conversation each project's main was in | When it changes |
| `main-contexts` | How full each main's conversation was | At the end of its turn |
| `screen-workers` | The workers on a Claude screen | When it changes |
| `worker-stops` | What each worker's last turn ended as and whose it was, by project and pane | When a turn ends, and when the next begins |
| `column-runs` | The columns' runs under way, the marks of those that ended, and the branches an agent in the sandbox worked on | When one of them changes |
| `seen-instructions` | The columns' instructions you have read and agreed to, with the agent and model named beside them, as hashes, each for one project | When you agree to one |
| `run-counts` | How often each card ran in a column, and why it last failed there | When a run starts or ends, and when you move the card |
| `run-moves` | The cards a run's result has moved since the forge was last asked about them | When one is moved, and when the forge has answered |
| `agent-panes` | The panes with an agent of the runner's, each with its folder and session, the agent picked for it and the session it goes on from | When one opens, closes or gets a new conversation |
| `agent-line` | The secret the agents' keys are worked out from, and the port they ask at | At the first launch, and when the port changes |
| `session-index` | The drawer's list of past sessions | When a row changes |
| `project-names` | The name each project's sessions go by | When one is given |
| `browser-tabs` | Your tabs in each project's browser | A second after a change |
| `git-folders` | Each project's own git folder, from before an agent ran there, null for none | At the first start of an agent there |
| `snoozes` | The Needs you rows you snoozed | On every change |
| `usage-counts` | Each session log's token counts | After the first sweep, then every ten minutes |

A write does not wait for the disk (records-decision-1): a crash of the app
loses only what was not written yet, a power cut can lose the last records too.
Only `git-folders` does wait. A write that fails (a full disk) is an error in the
log, and the app goes on with what it holds in memory.

## The agents' sessions

`agent_sessions` has a row for each session of an agent over ACP: its project, folder and
state, the level, model, effort and sandbox switches it started with, and whether the sandbox held
it. `agent_events` has what was said in it, by number. Both are copied from the runner's files,
`copied` being the last number the row has ([agents](../agents/README.md#the-runner),
agents-decision-5).

## The first start after 2.x

2.x kept each of these in a JSON file in userData. The first start reads them
in, in one transaction, before anything looks at the state
(`import-files.ts`, records-decision-6). The files stay as they were, so a 2.x
app opened later has its state from that day; what the two do after that is not
shared. `imported_files` says what became of each one:

- `imported`: read in, and named in the log;
- `missing`: not there, which the log says too;
- `damaged`: not the JSON 2.x wrote. The bar says which one and what it held,
  and that part starts empty;
- `skipped`: not looked at, since the records had been damaged and replaced. The
  bar and the log name the ones that are there; only the log says in which folder.

A file with a row there is never read again.

## Every file the app writes

Read in once and left as it was, in userData:

| File | Its kind now |
|---|---|
| `session.json` | `layout` |
| `pane-queue.json` | `pane-queue` |
| `chat-sessions.json` | `main-conversations` |
| `main-contexts.json` | `main-contexts` |
| `screen-workers.json` | `screen-workers` |
| `session-index.json` | `session-index` |
| `project-names.json` | `project-names` |
| `browser-tabs.json` | `browser-tabs` |
| `usage-counts.json` | `usage-counts` |

Still files, in userData:

| File | What for | Why it stays |
|---|---|---|
| `recents.json` | The projects opened before | Commands find a project's name in it with the app closed |
| `worktrees.json` | The worktrees the app made | The guard hook and `dashboard feedback` name the worktree by it, the app open or not |
| `jobs.json`, `jobs/` | The job queue, and each job's output | A job carries its shell's environment, tokens included, which the records' copies would keep |
| `friction.log`, `friction.log.1`, `friction-triage.json` | What confused an agent, and what was done about it | Commands write and read them |
| `dashboard.log`, and `.1` to `.4` | The log | Read when the app will not start |
| `skills-written.json` | The hash of each one-file skill the app wrote under `~/.claude` (not `/create-task`) | About those files: lost, a skill of a feature turned off can stay until it is written again |
| `whats-new.json`, `command-surface.json` | The build last shown, and the commands it had | About a build, not a person: lost, a list is shown once more |
| `session-socket` | Where the running app listens | Commands find the app by it |
| `commands/` | The command programs panes run | They are programs |
| `runner/` | The runner's socket and pid, what its agents said that is not copied yet, and what the sandbox made | A runner of an older build must not write in the records |
| `sockets/` | The socket `session-socket` names | It is a socket |
| `pane-host/`, `screen-host/` | The sockets, ids and token of the processes that keep panes through a restart | Those processes and the app find each other by them |
| `browser-files/`, `updates/` | Screenshots and long answers an agent reads, an update being fetched | Agents open them by path |
| `Partitions/`, `Local Storage/`, `Preferences` and the rest | Electron's own: sign-ins, caches | Electron's to write |

`Local Storage/` also holds the window's own choices: the board's filter and
sort, the drawer's width, which milestones are folded. Losing one costs a key
press, and main never needs it.

Still files, elsewhere:

| File | What for | Why it stays |
|---|---|---|
| `~/.dashboard/projects.yaml`, `pages/`, `discussions/`, `research/` | The list of projects, the manager's pages and what agents write for them | You and agents edit them |
| `<project>/.dashboard/` | Cards, notes, ink | In git with the project |
| `~/.config/dashboard/settings.json`, `.env` | Settings and secrets | You edit them |
| `~/.config/dashboard/pane-ports.json` | Which pane has which ports | Every copy of the app shares it |
| `~/.cache/dashboard/` | The heavy-run claim, temporary files | Shared by commands and copies |
| `~/.claude/usage-7d.json` | The usage limits as last read | The terminal's status line writes it too, and `dashboard budget` reads it |

Messages to a session are in no file but the records: the `messages` table
(`docs/messages`).

## Events

The `events` table is only added to; triggers in the file refuse a change or a
removal. Each row is what happened (`kind`), when (`time`, ISO in UTC), to which
`project` (its folder) and `card`, with the rest in `detail` as JSON. `AppEvent`
in `events.ts` lists the kinds:

| Kind | When | Detail |
|---|---|---|
| `card.moved` | A card changes column in an open project | `from`, `to`, and `by`: `app` or `outside` |

`outside` is every move the app did not write itself: the `board` command, a pull
or a sync that brought in somebody else's, a card file edited by hand. The
`board` command's moves are counted as outside even with the app running, when
the app writes the file for it.

It sees the moves the log sees (`board-changes.ts`), so one made while the app
is closed, or in a project that is not open, is in neither. An event that cannot be written is an
error in the log; what it was about goes on.

## Adding to it

A new table, column or index is a new step at the end of `LAYOUT_STEPS`, never
an edit to one there (records-rule-1), and its line in the snapshot in
`open-records.test.ts`. The modules here import nothing from Electron: the path
and what to tell come in as arguments.

## Files

Folder: `src/main/records/`.

- `records-file.ts`: which file is this copy's
- `app-records.ts`: what the launch calls: the opening, the reading in, then the
  events and the state
- `open-records.ts`: the look, the copy, the steps, the putting aside
- `layout-steps.ts`: the layout
- `events.ts`: the kinds of event, and the write
- `state.ts`: the kinds of state, and their reads and writes
- `import-files.ts`: 2.x's files, read in once

`testState()` and `testRecords()` in `src/main/testing/kept-state.ts` are the same in a file of
their own, for a test. `core.ts` opens it before it reads a project, and closes it last in the
quit.

## Scenarios

- Given a computer that never ran this version, when the app starts, then
  `~/.dashboard/dashboard.sqlite` is there and nothing on screen says so.
- Given a file at layout 1 and an app that knows 2, when it starts, then the
  records are at layout 2 with what they held, and `dashboard.sqlite.layout-1`
  holds them as they were.
- Given a step that fails, when the app starts, then a box says so, the app
  exits, and the file is at the layout it was at, every row in place.
- Given a file at layout 2 and an app that knows 1, when it starts, then a box
  says a newer Dashboard wrote it, and its bytes are the same after.
- Given a file that is not a database, or is cut short, when the app starts,
  then it opens with new records, the bar names the `.broken` file, and that
  file holds the same bytes.
- Given the records are damaged and `session.json` is in userData, when the app
  starts, then the window opens empty and the bar says the file was not read in.
- Given the installed app is running, when a second copy starts with its own
  `--user-data-dir`, then each has its own file and neither waits on the other.
- Given 2.x left five open projects and a start in the queue, when this version
  first starts, then the five are open as they were, the start is queued, and
  the old files hold the same bytes.
- Given the app is killed after a project was closed, when it starts again, then
  that project is still closed: the old `session.json` is not read again.
- Given `pane-queue.json` is cut short, when this version first starts, then the
  projects come back, the queue is empty, and the bar names the file.
- Given the disk is full on the first start, when the old files are read in,
  then a box says so, the app exits with nothing brought over, and the next
  start tries again.
- Given a card is dragged from Todo to Doing, when the events are read, then
  the last one is `card.moved` with that card's id.

## Open questions

- The events grow for ever. A card moved 50 times a day is about 3 MB a year, so
  nothing prunes them yet; a step that does has to drop the trigger first.
- The bar holds one message at launch, so one held after `were damaged`
  (a `.env` that will not load) is the one you read there. The log has both.
