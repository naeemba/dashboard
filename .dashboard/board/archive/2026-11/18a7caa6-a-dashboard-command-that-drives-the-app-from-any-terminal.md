---
id: 18a7caa6-7a3b-4d62-be09-34dc4e9074a7
title: A dashboard command that drives the app from any terminal
column: Done
order: 16.19402985074627
priority: high
parent: null
branch: work-board-card-18a7caa6-7a3b-4d62-be09-34d
pullRequest: 205
createdAt: 2026-11-01T19:56:29.756Z
updatedAt: 2026-11-04T11:46:43.315Z
finishedAt: 2026-11-04T11:46:43.315Z
---

One command, `dashboard`, that drives the app from any terminal, for the user and for Claude sessions outside the app's panes.

Today: `~/.local/bin/dashboard` only launches the app. The CLI (`project|pane|board`) is `node "$DASHBOARD_COMMAND"`, and only panes the app opened carry that variable, so a plain terminal or a Claude session elsewhere cannot use it.

Shape
- `dashboard` with no arguments opens the app, as today.
- `dashboard <noun> <verb> ...` runs the CLI: the same entry as `$DASHBOARD_COMMAND`, run with Electron's bundled Node (`ELECTRON_RUN_AS_NODE=1`), so no system node is needed. `rebuild.sh` installs the launcher in `~/.local/bin` (and the mac equivalent).
- `dashboard --help` and `dashboard <noun> --help` print usage written for a reader who has never seen the app; this is how Claude learns it.
- `$DASHBOARD_COMMAND` keeps working inside panes.

When it opens the app
- Commands that need the running app (`pane ...`, `project open/close/focus`) connect to its socket. If no app answers, they start it detached, wait for the socket (with a timeout and a clear failure line), then act.
- Commands that work on files never start the app: `board list/show/add/move/set/comment` read and write `.dashboard/board.json` through `board-store.ts`, and the app already watches the folder. Otherwise a Claude session in another repo running `dashboard board list` makes a window pop up.
- Starting the app from the command is the user's ask in the moment, so workflow-rule-1 is not broken; quitting, restarting or replacing it stays out of the command.

Commands (only what is used; add more when a real need shows up)
- project: list (open projects and those in ~/.dashboard/projects.yaml), open <name|aka|path>, close <name> (refused while a pane is busy, using closeRefusal), focus <name> (switch to its tab), init.
- pane: claim [--project], run <id> [--card|--worktree] "<prompt>", list [--all], send <id> "<text>" (type into a pane), release <id>.
- board: as today, plus --project <name> to name a board other than the current folder's.
- Not in scope: the drawer, notes, settings, layout. Mirroring the whole UI is weeks of work nobody calls.

Context outside a pane
- A pane knows its project; a plain terminal does not. `pane claim` outside a pane needs --project, else it is refused with a line saying so. `board` without --project uses the board of the current folder or its repo root, else refuses. Never guess a target.
- Refusals come back as values over the socket (errors-rule-2) and print through failureText (errors-rule-1); exit code non-zero.

Security
- The socket lets anything that reaches it start a Claude pane with any prompt in any project. Check it is created inside a user-only directory with mode 0600 (and fix it if not); the command must not widen access (no TCP, no world-readable path).

Teaching Claude
- A short section for the user's global CLAUDE.md, shipped in docs/command/README.md for the user to copy (the app does not edit the user's files): "`dashboard --help` drives the Dashboard app: open projects, dispatch panes, move cards."

Docs and tax
- docs/command: README, decisions (one name for launcher and CLI; app started only by commands that need it), history. Version bump (minor). Tests for the decisions: which commands need the app, the context resolution, the launch-and-wait timeout.

<!-- comment 2026-11-04T11:46:43.315Z -->

Shipped in #205: dashboard launcher from rebuild.sh, --help for newcomers, app started on demand by pane/project commands (never by board or notify), socket pointer in userData (0600, atomic), board --project and refusal outside a project, pane send, project focus, project list open marks, docs/command decisions 2-4. Not done: ELECTRON_RUN_AS_NODE (fuse off; launcher uses node, command-decision-3); no version bump (workflow-rule-3); real-app hand check pending a rebuild.
