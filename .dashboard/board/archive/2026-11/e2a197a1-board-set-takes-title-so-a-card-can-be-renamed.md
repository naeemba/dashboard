---
id: e2a197a1-7b33-4060-97c8-a0c27f0f7a95
title: board set takes --title, so a card can be renamed
column: Done
order: 418
priority: low
parent: null
branch: board-set-takes-title-so-a-card-can-be-rena
pullRequest: 498
createdAt: 2026-11-30T08:57:52.718Z
updatedAt: 2026-11-30T14:03:30.985Z
finishedAt: 2026-11-30T14:03:30.985Z
---

board set has --branch, --pull-request, --priority and --notes but no --title, so when a card's ask is rewritten (7d555cce, 2026-11-30) its title stays stale. Ask: board set <id> --title "<text>", in the command and the MCP board_set tool, through board.ts/board-store.ts. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T13:32:00.373Z -->

Overlap check: PR #497 (7d555cce, job queue) also edits src/main/command/mcp-tools.ts (adds job_* tools at the end of DASHBOARD_TOOLS) and mcp-tools.test.ts (imports JOB_USAGE into the usages map). This card changes the board_set line in mcp-tools.ts and adds a test in mcp-tools.test.ts checking every flag a verb's usage lists is a tool parameter; that test will also run over job usage once both land. Different hunks, small textual conflict risk. Other files (board-cli.ts, board-usage.ts, board.ts, docs/board) not touched by any open PR.

<!-- comment 2026-11-30T13:52:09.391Z -->

Pull request #498 opened: board set takes --title, so a card can be renamed https://github.com/naeemba/dashboard/pull/498

<!-- comment 2026-11-30T14:02:07.602Z -->

Review loop: converged, ready to merge. 1 round; one nit fixed (stray blank line in mcp-tools.test.ts, 7ebdc20a), 0 rejected, nothing open. No conflicts with main. CI passed on the head commit. Step 1 printed: was ready.

<!-- comment 2026-11-30T14:03:30.948Z -->

Pull request #498 merged: board set takes --title, so a card can be renamed https://github.com/naeemba/dashboard/pull/498
