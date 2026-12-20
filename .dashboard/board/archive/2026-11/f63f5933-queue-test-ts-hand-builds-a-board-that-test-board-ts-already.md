---
id: f63f5933-5314-4288-b694-46451296fcd2
title: queue.test.ts hand-builds a board that test-board.ts already builds
column: Done
order: 405
priority: low
parent: null
branch: queue-test-ts-hand-builds-a-board-that-test
pullRequest: 485
createdAt: 2026-11-28T19:54:44.709Z
updatedAt: 2026-11-29T08:33:39.874Z
finishedAt: 2026-11-29T08:33:39.874Z
---

[nit] [out-of-scope] src/main/actions/pane/queue.test.ts:78 builds a board from card ids with a reduce over addCard on emptyBoard(). src/shared/board/test-board.ts already exports board(...columns), where each title is also the card's id. Cost: one more hand-rolled copy of a fixture, which drifts from the shared one. Issue: https://github.com/naeemba/dashboard/issues/440 Review: https://github.com/naeemba/dashboard/pull/438#discussion_r4728576857

<!-- comment 2026-11-29T04:16:27.533Z -->

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T04:23:26.592Z -->

Pull request #485 opened: Build the default-column test boards with one shared boardWith https://github.com/naeemba/dashboard/pull/485

<!-- comment 2026-11-29T04:35:50.606Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed, 4 findings fixed (33126ec5, 4f93d10e, a388d610, 45753f06), none rejected, final check accepted all 4, no conflicts, CI green on the head commit. Note: 33126ec5 restores the hand-built addCard board at queue.test.ts:78, the line this card named, because the --after test needs titles distinct from ids; boardWith now throws on an unknown column, and start.test.ts's local helper was renamed.

<!-- comment 2026-11-29T08:33:39.838Z -->

Pull request #485 merged: Build the default-column test boards with one shared boardWith https://github.com/naeemba/dashboard/pull/485
