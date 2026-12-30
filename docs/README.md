# Docs

One folder per feature. Each feature's `README.md` lists the files it owns,
what it does, its acceptance scenarios and open questions; `hard-rules.md`,
`decisions.md` and `history.md` appear with their first entry. A file is
claimed by one feature only, in that feature's README.

Every rule and decision has a stable id, `<feature>-rule-N` and
`<feature>-decision-N`, never renumbered. History lines, pull requests and
commits cite the id.

A change's history line goes in the change's commit, before its pull request
is opened: the date and why, with no pull request number, which nobody has
yet. `git log` finds the pull request that merged it.

A hard rule's one line is in `CLAUDE.md`, unless its entry names the test,
lint or CI step that holds it.

## Features

| Feature | What it is |
|---|---|
| [app](app/README.md) | The window, its pages, restore, the log and shared helpers |
| [welcome](welcome/README.md) | A new user's first launch: their agent, a first project, how much freedom agents get, and the look |
| [panes](panes/README.md) | A project's terminals: main on the left, workers on the right |
| [workers](workers/README.md) | Main dispatching into worker panes, the `session` command, resume |
| [chat](chat/README.md) | The Claude screen: the project's main session as an Agent SDK chat |
| [nvim](nvim/README.md) | The editor view, scrollback and file paths opened in it |
| [board](board/README.md) | The kanban board and the `board` command |
| [skills](skills/README.md) | The Claude Code skills the app installs: `/create-task`, `/adopt-docs`, `dashboard-browser` and `dashboard-pages` |
| [command](command/README.md) | The `dashboard` command from any terminal: `board`, `pane` and `project` behind one entry, and the same verbs as MCP tools |
| [projects](projects/README.md) | `~/.dashboard/projects.yaml` and `dashboard project find`, `list`, `init`, `open`, `close` and `focus` |
| [actions](actions/README.md) | What the app does on request — card, pane, worktree, project, session and settings — defined once in main for the screen and the command, and the plan for the rest |
| [ship](ship/README.md) | A card into a worktree with an agent, the review, the worktree list |
| [notes](notes/README.md) | Text and handwriting notes per project |
| [browser](browser/README.md) | A web browser per project, as one of its modes: tabs, address bar, its own sign-ins |
| [drawer](drawer/README.md) | The drawer's tools: the app's Claude sessions, an Explorer of files |
| [manager](manager/README.md) | The first tab: its terminals, browser and pages, what wants you, every board |
| [usage](usage/README.md) | Token usage per project and per pane |
| [markets](markets/README.md) | The date, weather and prices along the manager page's foot |
| [remote-host](remote-host/README.md) | A second screen connected to another Dashboard's session |
| [features](features/README.md) | The one list of the app's features and what each owns, which every door reads |
| [settings](settings/README.md) | The settings file and screen |
| [updates](updates/README.md) | A newer release said on the status bar, downloaded and installed from the UI |
| [keys](keys/README.md) | The shortcut table, modes, help dialog and which-key strip |
| [errors](errors/README.md) | Refusals, failures nothing caught, failures at launch |
| [processes](processes/README.md) | The systemd scope each pane runs in, and the agents, panes and jobs slices |
| [sandbox](sandbox/README.md) | Any program started with limits on what it reads, writes and reaches, a switch for each |
| [jobs](jobs/README.md) | The machine-wide queue of heavy runs, and the guard that sends them there |
| [agents](agents/README.md) | v3's connection to any coding agent over ACP, in one message format, the recipes, the profiles and rules that say which agent does what, and the runner that keeps agents working while the app is closed. No screen yet |
| [records](records/README.md) | The app's own records in one SQLite file: its layout steps, copies, damage, the state a restart brings back, 2.x's files read in once, every file the app writes and why, and the events table |
| [messages](messages/README.md) | What the app and the sessions say to a session, kept in the records until it arrives, and `dashboard message send` |
| [friction](friction/README.md) | What got in the agents' way: the app's refusals and failures, the agents' feedback, the manager's Feedback section |

## Cross-cutting

Rules that hold for every feature. `CLAUDE.md` states each in one line, unless a tool holds it.

| Folder | What it is |
|---|---|
| [conventions](conventions/README.md) | Keyboard first, `dir="auto"`, `hidden` against the stylesheet, 600 code lines a file |
| [workflow](workflow/README.md) | Never restart the app, a decision gets a test, the build stamps its commit |

Profiling of the whole app, how to rerun it on a demo instance, and what each
run found are in [`performance/`](performance/README.md).

Reviews of the whole app are in `review/`, one file per date. They argue
with the decisions above and are inputs, not the record: a verdict changes
nothing until a card acts on it.

Research studies kept for later, each dated and none a rule, are in
[`research/`](research/README.md).

Older design specs and plans are in `superpowers/`; they are inputs, not the
record.
