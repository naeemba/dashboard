---
id: 9f7e70a1-425d-4db6-85ab-60482bca4212
title: Keep the pane failed hook from starting the app
column: Done
order: 16.65671641791045
priority: high
parent: null
branch: keep-the-pane-failed-hook-from-starting-the
pullRequest: 469
createdAt: 2026-11-28T21:34:57.740Z
updatedAt: 2026-11-29T02:21:34.687Z
finishedAt: 2026-11-29T02:21:34.687Z
---

Whole-app review 2026-11-29.
Problem: mayStartApp (reach-app.ts:28-32) is `commandArguments[0] !== 'notify'`. The StopFailure hook added on 2026-11-28 (TURN_FAILED_HOOK, dispatch.ts:68) runs `node "$DASHBOARD_SESSION" failed "$DASHBOARD_PANE" ...`. That goes through runSessionProgram and askRunningApp (session-socket.ts:121-122) to mayStartApp(['failed', ...]), which returns true. COMMAND_ONLY in mcp-tools.ts:144-145 already names both `pane notify` and `pane failed` as hooks, but the start-or-not rule keeps its own one-item list. The test (reach-app.test.ts:61-67) covers only notify. command-decision-2 (docs/command/README.md:143-144, 'When it starts the app') says a worker's hook never starts the app; it predates workers-decision-14, which added `failed`.
What happens: you quit Dashboard while a terminal worker the pane host kept is mid-turn. The API answers `overloaded`, StopFailure fires, and a Dashboard window opens on its own.
Root fix: export a HOOK_VERBS list (`['notify', 'failed']`) from session-cli.ts and have mayStartApp refuse any verb in it.
Deleted: the hard-coded `'notify'` comparison.
Guard: add a `failed` case to the mayStartApp test. Docs: name `pane failed` beside `pane notify` in docs/command/README.md 'When it starts the app' and in command-decision-2. COMMAND_ONLY's prose rows can stay.
Files: src/main/command/reach-app.ts, src/main/command/reach-app.test.ts, src/main/workers/session-cli.ts, docs/command/README.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:43:33.051Z -->

Pull request #469 opened: Keep the pane failed hook from starting the app https://github.com/naeemba/dashboard/pull/469

<!-- comment 2026-11-29T02:21:07.321Z -->

Review loop converged, ready to merge. 1 round: one low-severity finding fixed in 47457da7 (the app-handshake.ts comment and workers-decision-4 wrongly said an app from before 'failed' refuses it in parseSessionCommand; it refuses it in the handshake as another build). Nothing rejected or left open, no conflicts, CI green on the head commit. Step 1 printed 'was ready'.

<!-- comment 2026-11-29T02:21:34.666Z -->

Pull request #469 merged: Keep the pane failed hook from starting the app https://github.com/naeemba/dashboard/pull/469
