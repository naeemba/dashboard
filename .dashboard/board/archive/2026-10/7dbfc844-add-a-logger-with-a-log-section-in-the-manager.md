---
id: 7dbfc844-78a3-4661-9b7b-a855fe3eefe3
title: Add a logger with a log section in the manager
column: Done
order: 65
priority: medium
parent: null
branch: logger
pullRequest: 81
updatedAt: 2026-10-25T13:28:40.862Z
finishedAt: 2026-10-25T13:28:40.862Z
---

JSON-lines log in userData, rotated across 5 files of 5 MB (25 MB total). Main writes; the renderer sends over log:write, reads with log:read, and gets live updates via log:appended. Fifth manager section "log": rows newest first, level and text filter, Enter opens the entry. Logs errors (every failureText), app/project/pane/agent lifecycle, card moves, ships, worktrees and board CLI writes. Never pane output, typed text or command arguments.

<!-- comment 2026-10-25T12:32:32.973Z -->

PR #81 open: JSON-lines log in five rotated 5 MB files, a log section in the manager with a filter, failures and lifecycle events logged. Not done: board-kind errors log as error; command-screen runs not logged.

<!-- comment 2026-10-25T13:28:40.862Z -->

Merged PR #81 (v1.16.0): application log in five rotated 5 MB JSON-lines files with a log section in the manager. Two review rounds. Follow-up: a project opened without a .dashboard folder gets no board watcher, so board command moves there go unlogged until the board is opened.
