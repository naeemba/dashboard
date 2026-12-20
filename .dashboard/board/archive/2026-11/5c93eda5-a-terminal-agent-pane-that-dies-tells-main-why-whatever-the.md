---
id: 5c93eda5-635b-4cac-a3e7-491206f84fc7
title: A terminal agent pane that dies tells main why, whatever the cause
column: Done
order: 419
priority: medium
parent: null
branch: a-terminal-agent-pane-that-dies-tells-main
pullRequest: 499
createdAt: 2026-11-30T10:13:21.627Z
updatedAt: 2026-11-30T14:45:30.551Z
finishedAt: 2026-11-30T14:45:30.551Z
---

Found by #493 (card 4bd46135, 2026-11-30): a terminal agent pane whose Claude dies of anything but an out-of-memory kill tells main nothing; screen workers already report their end. Ask: the terminal pane exit path in main.ts reports every agent death to the pane's main with the exit code/signal and the end of its output, through the same ended() path #493 added for screen workers. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T14:04:00.250Z -->

Overlap check: #497 (card 7d555cce, job queue) shares files with this card but not the area: src/main/main.ts (its hunks are imports, the jobs runner, setPaneCommand and workerAnswers ports; this card changes the paneShells ended handler around line 229), docs/processes/README.md + history.md, docs/workers/history.md. Expect a small textual merge, no logic conflict. Plan: every terminal pane death already routes through paneShells' ended -> settleDeadAgent (out-of-memory.ts), which tells main only on an OOM kill; change it to always call workerAnswers.ended with the OOM line or the exit code/signal plus the pane's printed tail. Screen workers already go through ended(); host loss, spawn failure and pane exits all reach the same ended handler.

<!-- comment 2026-11-30T14:09:28.597Z -->

Pull request #499 opened: Tell main of every terminal agent death, with its exit code and last printed lines https://github.com/naeemba/dashboard/pull/499

<!-- comment 2026-11-30T14:44:32.505Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed, floor low): round 1 fixed 3 review threads (3d10fb74), round 2 added the low-tier tests for a signal crossing the pane host and the unnamed-signal deathText fallback (60c73a55, final check accepted). Nothing rejected, nothing blocked on a person, no conflict with main. CI passed on the head commit. Scope and design unchanged.

<!-- comment 2026-11-30T14:45:30.525Z -->

Pull request #499 merged: Tell main of every terminal agent death, with its exit code and last printed lines https://github.com/naeemba/dashboard/pull/499
