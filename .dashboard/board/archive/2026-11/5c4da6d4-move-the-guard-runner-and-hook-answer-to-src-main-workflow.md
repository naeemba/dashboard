---
id: 5c4da6d4-cce9-415f-8345-1d5d679f80b4
title: Move the guard runner and hook-answer to src/main/workflow
column: Done
order: 673
priority: low
parent: null
branch: move-the-guard-runner-and-hook-answer-to-sr
pullRequest: 474
createdAt: 2026-11-28T21:37:44.425Z
updatedAt: 2026-11-29T02:34:12.575Z
finishedAt: 2026-11-29T02:34:12.575Z
---

Whole-app review 2026-11-29.
Problem: board-program.ts does two jobs: lines 35-132 run the `board` command, lines 134-216 are the `board guard` hook (guardAnswer chaining the board, running-app, package-manager, test-run and worktree guards; GuardMachine; procProcesses, terminal, workingFolder and gitWorktrees reading /proc and `git worktree list`). hook-answer.ts (1-134) sits in src/main/board/ though its importers are board-guard.ts, actions/pane/send.ts and five src/main/workflow files. workflow-decision-7 (docs/workflow/decisions.md:202-206) and board-decision-8 fix the single `board guard` command and settings entry, not the file layout. The file is 231 lines, so nothing forces this.
What happens: no runtime effect. Adding a sixth guard or changing how processes are read on a mac means editing the board program; someone looking in src/main/workflow for the guard wiring does not find it.
Root fix: move hook-answer.ts and its test to src/main/workflow/, update its importers. Move guardAnswer, GuardMachine, the /proc and worktree readers and guard() into src/main/workflow/guard-program.ts. runBoardProgram keeps a one-line dispatch to it for `guard`, so the command, settings entry and doors stay the same. Update the file lists in docs/workflow and docs/board that name these files.
Deleted: lines 134-216 of board-program.ts.
Guard: the existing guard tests pass after the move.
Files: src/main/board/board-program.ts, src/main/board/hook-answer.ts, src/main/workflow/guard-program.ts, src/main/workflow/running-app-guard.ts, src/main/workflow/package-manager-guard.ts, src/main/workflow/worktree-guard.ts, src/main/workflow/heavy-run-wait.ts, src/main/workflow/test-run-guard.ts, src/main/board/board-guard.ts, src/main/actions/pane/send.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T02:17:38.674Z -->

Overlap check: #461 (tests-that-still-fail-only-under-load) edits src/main/board/board-program.test.ts (drops the 60s timeout on the git describe, line 38) and docs/workflow/README.md, decisions.md, history.md. This card moves the 'board guard' describe (lines 176+) of that test file to src/main/workflow/guard-program.test.ts and edits docs/workflow file lists. Different hunks, expected to merge cleanly. No other open PR touches board-program.ts, hook-answer.ts or the workflow guards.

<!-- comment 2026-11-29T02:22:15.736Z -->

Pull request #474 opened: Move the board guard runner and hook-answer to src/main/workflow https://github.com/naeemba/dashboard/pull/474

<!-- comment 2026-11-29T02:33:52.989Z -->

Review loop: converged, ready to merge (floor-addressed, 1 round). Merged origin/main to clear GitHub's conflict flag (clean, daffa8cf). One low finding fixed in 06937965: docs/board/README.md's board guard sentence now names the test-run guard. Final check accepted it. CI passed on the head commit. Nothing open.

<!-- comment 2026-11-29T02:34:12.551Z -->

Pull request #474 merged: Move the board guard runner and hook-answer to src/main/workflow https://github.com/naeemba/dashboard/pull/474
