---
id: a68027aa-5130-4149-afb2-7f93f3d2bef1
title: Each pane gets its own port range in its environment
column: Done
order: 417
priority: low
parent: null
branch: each-pane-gets-its-own-port-range-in-its-en
pullRequest: 495
createdAt: 2026-11-30T08:54:25.425Z
updatedAt: 2026-11-30T14:01:29.915Z
finishedAt: 2026-11-30T14:01:29.915Z
---

From the 2.62.0 retro: a Lighthouse worker found port 3000 taken by another worktree's dev server and nearly pkill'd it, then ran a temporary spec copy on 3457. Ask: each pane's environment carries a PORT (and a small range) unique on the machine, documented for workers in the work-card skill. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T11:45:23.646Z -->

Pull request #495 opened: Each pane gets its own port range in its environment https://github.com/naeemba/dashboard/pull/495

<!-- comment 2026-11-30T14:00:05.300Z -->

Review loop converged, ready to merge. 2 rounds: round 1 found 7 issues, all fixed in e992db56 and none rejected; round 2 found nothing new. GitHub said the PR conflicted with main, but merging main went through cleanly (1f049e09) and pnpm check passed on the merge. CI passed on the head commit. Nothing left open.

<!-- comment 2026-11-30T14:01:28.859Z -->

Pull request #495 merged: Each pane gets its own port range in its environment https://github.com/naeemba/dashboard/pull/495
