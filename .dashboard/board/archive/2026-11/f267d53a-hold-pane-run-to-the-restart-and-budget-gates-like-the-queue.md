---
id: f267d53a-9b45-4498-aaec-284c653c1c3c
title: Hold pane run to the restart and budget gates like the queue
column: Done
order: 16.66169154228856
priority: high
parent: null
branch: hold-pane-run-to-the-restart-and-budget-gat
pullRequest: 472
createdAt: 2026-11-28T21:35:04.274Z
updatedAt: 2026-11-29T02:21:37.115Z
finishedAt: 2026-11-29T02:21:37.115Z
---

Whole-app review 2026-11-29.
Problem: hold() (queue.ts:290-298) asks only `capReached(taken(ports), ports.cap(), projectPath)`. The queue's drain also waits on `ports.budget` (budgetHold, queue.ts:112-122) and on `ports.pool.ready` (RESTARTING, queue.ts:103-106: 'the panes a restart brings back are not all back yet'). `pane run` (session-requests.ts:756-764) and the MCP tool pane_run reach only hold(). workers-decision-11 says 'No start goes around it' and lists run among the starts held through the pool's hold; it exempts only Restore, `pane send` and New Claude.
What happens: right after a restart, before session:restored marks the pool ready (main.ts:747), `taken` does not count the restored workers, so a `pane run` starts a fifth worker under a cap of 4. With a weekly budget limit set and reached, `pane start` answers `queued q7: held: 7-day usage ...` but `mcp__dashboard__pane_run` on a claimed pane starts the worker anyway.
Root fix: one start-gate helper in queue.ts that returns the first reason a start must wait (restart not ready, budget hold, cap). hold() and the drain (unlooked/next) both read it, so a gate added later covers run too. hold() refuses with the same reason text the queue shows. If skipping the budget for run is intended (SESSION_USAGE only says 'refused at the cap'), keep the restart gate and say so in workers-decision-11 instead.
Deleted: the separate gate checks inside the drain, replaced by the helper.
Guard: queue tests that hold() refuses while `!pool.ready` and while the budget holds, and passes once both clear.
Files: src/main/actions/pane/queue.ts, src/main/workers/session-requests.ts, src/main/workers/pane-pool-ports.ts, docs/workers/decisions.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:58:33.202Z -->

Pull request #472 opened: Hold pane run to the restart and budget gates the queue reads https://github.com/naeemba/dashboard/pull/472

<!-- comment 2026-11-29T02:14:25.185Z -->

Review loop: floor-addressed after 1 round, 3 low/nit threads all fixed (5f43f60a, 4e8ad620, afb773ef), final check accepted all 3, no conflict, nothing blocked on a person. CI red on afb773ef: only source-files.test.ts fails, flagging src/main/actions/input.test.ts and src/main/app/read-once.test.ts, neither in this PR. Main has the same failure, and #473 (merged into main) is aimed at it. Re-run CI once main is green; otherwise ready to merge.

<!-- comment 2026-11-29T02:20:15.288Z -->

Merged origin/main (with #473's fix) as 02e7dc97, no rebase. source-files, queue and workers tests pass locally (501/501). CI green on 02e7dc97. Converged, ready to merge.

<!-- comment 2026-11-29T02:21:37.064Z -->

Pull request #472 merged: Hold pane run to the restart and budget gates the queue reads https://github.com/naeemba/dashboard/pull/472
