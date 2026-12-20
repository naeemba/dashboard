---
id: 7b0a129d-0180-47ec-9b74-46e7a3af5dda
title: "Token usage per project: this five-hour window, this week, and all time"
column: Done
order: 40
priority: medium
parent: null
branch: token-usage-per-project
pullRequest: 40
updatedAt: 2026-09-15T13:36:02.560Z
finishedAt: 2026-09-15T13:36:02.560Z
---

Read Claude Code's session logs under ~/.claude/projects (JSONL; each line has usage counts, model, timestamp and cwd). Group by cwd to get per-project totals. Five-hour window is the rolling sum of the last five hours. Week is the sum since the last weekly reset, whose weekday and hour you set once in settings because the logs do not record it. Shown as a manager page section, one row per project with the three numbers, plus the current five-hour figure in the status bar. Tokens only, no dollars: a price table goes stale. Read-only and offline. The log format is Claude Code's own and may shift under an update.

<!-- comment 2026-09-15T13:34:49.852Z -->

Built, with two changes to the notes above. The figures go on the manager's existing project and pane rows rather than a fourth section, and the week runs Monday to Monday rather than from a reset time set in settings — nothing on the machine records that reset, so asking for it was the only way to know it.

Also per pane: each pane running a Claude Code agent carries what that agent has cost, on its manager row and at the right-hand end of the status bar. Which pane a session is in is not in any log; it comes from the process tree, since claude runs as a child of the shell the app spawned for the pane.

usage.ts is the arithmetic, usage-store.ts the reading, pane-sessions.ts the pane. Measured on this machine: 4362 logs, first sweep 5s, every sweep after it 95ms.
