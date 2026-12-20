---
id: d4f3e54a-1d3b-496c-93db-94315585478e
title: Interpolate the default worker caps into the usage texts
column: Done
order: 398
priority: medium
parent: null
branch: interpolate-the-default-worker-caps-into-th
pullRequest: 479
createdAt: 2026-11-28T21:36:11.486Z
updatedAt: 2026-11-29T03:28:35.601Z
finishedAt: 2026-11-29T03:28:35.601Z
---

Whole-app review 2026-11-29.
This merges three findings that report the same duplication.
Problem: settings.ts:100-101 exports `DEFAULT_WORKER_CAP = 4` and `DEFAULT_TOTAL_WORKER_CAP = 8`, used only at settings.ts:181. The numbers are typed by hand in board-usage.ts:29 ('settings workers.cap, 4 in a project, or workers.totalCap, 8 in all'), session-cli.ts:96-97 SESSION_USAGE ('workers.cap, 4 ... workers.totalCap, 8') and dispatch.ts:120-121 mainPrompt ('workers.cap, 4 a project, and workers.totalCap, 8 in all, by default'). dispatch.ts:94-101 startUsage also copies SESSION_USAGE's `pane start` synopsis (session-cli.ts:78-79).
What happens: raise the default to 6 and the settings parse 6, but `board` help, `pane` help and every main's system prompt still say 4. Main plans its fan-out around 4 slots, or reads a fifth start being queued as a bug.
Root fix: interpolate `${DEFAULT_WORKER_CAP}` and `${DEFAULT_TOTAL_WORKER_CAP}` in the three texts (main may import shared). dispatch.ts lines are fixed-width wrapped with a 25-space indent; keep the wrap. Do not force one shared sentence: the three texts word the queue answer for different readers. Optional: build mainPrompt's start synopsis from one exported line in session-cli.ts with the platform flag (--terminal/--screen) swapped in.
Deleted: the literal 4s and 8s.
Guard: one test that each usage text contains the current constant values (so changing a default without the text is impossible to miss).
Files: src/shared/settings/settings.ts, src/main/board/board-usage.ts, src/main/workers/session-cli.ts, src/main/workers/dispatch.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T03:10:03.020Z -->

Pull request #479 opened: Read the default worker caps from settings in the usage texts https://github.com/naeemba/dashboard/pull/479

<!-- comment 2026-11-29T03:21:29.391Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed). Its one low finding was fixed in b46cc495: 'by default' added after the interpolated caps in SESSION_USAGE and board-usage, rewrapped to the same width. The final check accepted it. CI green on the head commit, no conflicts, nothing open.

<!-- comment 2026-11-29T03:28:35.541Z -->

Pull request #479 merged: Read the default worker caps from settings in the usage texts https://github.com/naeemba/dashboard/pull/479
