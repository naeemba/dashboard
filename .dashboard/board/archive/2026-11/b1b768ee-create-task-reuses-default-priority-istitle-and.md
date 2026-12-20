---
id: b1b768ee-669a-452c-8092-e77950e39e00
title: create-task reuses DEFAULT_PRIORITY, isTitle and noSuchPriority
column: Done
order: 377
priority: medium
parent: null
branch: create-task-reuses-default-priority-istitle
pullRequest: 454
createdAt: 2026-11-28T21:35:50.740Z
updatedAt: 2026-11-29T01:02:18.924Z
finishedAt: 2026-11-29T01:02:18.924Z
---

Whole-app review 2026-11-29.
Problem: create-task.ts:24 re-declares `const DEFAULT_PRIORITY: Priority = 'medium'`, a copy of the export at board.ts:9 (create-task.ts already imports from shared/board/board). create-task.ts:47 `if (title === '') return { message: 'a --title is required' }` restates isTitle (board.ts:302-304, whose comment at 298-300 says the places that refuse a title must agree). create-task.ts:49 prints its own `--priority must be one of: ...`, while board-cli.ts:82-84 noSuchPriority says `not a priority: x; one of ...` (used at board-cli.ts:260). The card is then written by the board command's own `add`, which checks all of this again.
What happens: change the default priority in board.ts and cards filed through /create-task and claude-pr-loop still come in as 'medium'. Tighten isTitle and create-task passes a title the board add then refuses, so the skill run fails after it has already made its throwaway worktree.
Root fix: import DEFAULT_PRIORITY from board.ts; use isTitle for the title check; move noSuchPriority next to isPriority in board.ts, export it, and call it from create-task.ts and board-cli.ts. create-task's flags stay the same (its interface, create-task.ts:10).
Deleted: the local DEFAULT_PRIORITY, the bare `title === ''` test and create-task's own priority sentence.
Guard: a create-task test that a bad --priority gives noSuchPriority's text and a whitespace-only --title is refused.
Files: src/main/board/create-task.ts, src/shared/board/board.ts, src/main/board/board-cli.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T23:58:22.821Z -->

Overlap: PR #449 (create-task publishes through the board sync core) also edits src/main/board/create-task.ts, but only its header comment at line 7. This card changes lines 2, 24 and 46-49 of that file plus board.ts and board-cli.ts, which #449 does not touch; expect no conflict.

<!-- comment 2026-11-29T00:26:49.673Z -->

Pull request #454 opened: create-task asks board.ts for its default priority, title check and priority refusal https://github.com/naeemba/dashboard/pull/454

<!-- comment 2026-11-29T01:01:36.229Z -->

Review loop: floor-addressed after 1 round, ready to merge. The round's only finding was low: create-task did not yet refuse a title starting with a dash before making its worktree. Fixed in 3cea4c78, which exports board-cli.ts's dash-title refusal as a predicate that create-task calls, with a test and a docs line. The final check accepted it; it had no re-review. No conflicts, CI green on 3cea4c78. Step 1 printed 'was ready', so the PR is marked ready again.

<!-- comment 2026-11-29T01:02:18.895Z -->

Pull request #454 merged: create-task asks board.ts for its default priority, title check and priority refusal https://github.com/naeemba/dashboard/pull/454
