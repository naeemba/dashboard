---
id: 8efe48ca-8064-4fc4-a18e-f95ccc9e6f84
title: "Queue cap held: no fifth pane past workers.cap, and pane finish right after a Done move"
column: Done
order: 366
priority: medium
parent: null
branch: queue-cap-held-no-fifth-pane-past-workers-c
pullRequest: 443
createdAt: 2026-11-28T18:46:32.532Z
updatedAt: 2026-11-28T21:17:20.141Z
finishedAt: 2026-11-28T21:17:20.141Z
---

Retro 2026-11-28 (kamandsystem main 7c3819c1): 'The app started a fifth pane, but your cap is 4.' One suspect: nestedReview in src/main/actions/pane/queue.ts:187 begins a review without the cap; also the review swap reusing a freed pane, and workers told to run pr-loop by hand while the app's queued review also starts. Trace the actual start from the app log before fixing. Also seen: pane finish answered '1:2's work is not in: no card of its is Done or Cancelled' just after the worker moved its card to Done: find whether finish reads a board before the move's write lands. Every way a pane starts must go through one cap check.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T20:38:26.071Z -->

Pull request #443 opened: Hold the worker cap: no fifth pane past workers.cap, and pane finish right after a Done move https://github.com/naeemba/dashboard/pull/443

<!-- comment 2026-11-28T21:16:20.501Z -->

Review loop: converged, ready to merge. One round, floor-addressed at low: 3 low/nit threads, all fixed (stale SlotLook.workIn comment, queue.test.ts case for a rejected hold start clearing held, bare boolean in finishedCard named), commits e4c145cc a3f3170f f8b1af90. Final check accepted all 3. No conflicts with main, CI green on the head commit. Nothing open.

<!-- comment 2026-11-28T21:17:20.092Z -->

Pull request #443 merged: Hold the worker cap: no fifth pane past workers.cap, and pane finish right after a Done move https://github.com/naeemba/dashboard/pull/443
