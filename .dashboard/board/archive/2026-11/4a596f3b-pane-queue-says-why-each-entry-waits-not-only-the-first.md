---
id: 4a596f3b-3972-4251-ad2a-7bbbcaa9402e
title: pane queue says why each entry waits, not only the first
column: Done
order: 363
priority: urgent
parent: null
branch: pane-queue-says-why-each-entry-waits-not-on
pullRequest: 439
createdAt: 2026-11-28T18:46:06.974Z
updatedAt: 2026-11-28T20:22:28.894Z
finishedAt: 2026-11-28T20:22:28.894Z
---

Retro 2026-11-28: nextToStart in src/main/workers/pane-pool.ts:186-189 explains only entries[0]. Kamandsystem's queue said 'held: q12039 waits on card b7455bd1'; its main read it as the whole queue stuck behind that card, withdrew the app's reviews and told six workers to run pr-loop by hand, which gave #72 and #75 two review loops each. The reviews were really held by kamandsystem's project cap (4 of 4). Wanted: queueText prints each entry's own reason on its line (waits on card X / waits for a slot: kamandsystem runs 4 of 4 / project not open), and the held line only for a cap that holds everything. The same reason must reach the 'queued qN, 3rd: ...' answer of pane start and ship, the workers popup (entries()), and the MCP pane_queue tool: one function producing it. Update docs/workers and the mainPrompt text in src/main/workers/dispatch.ts if it describes the queue.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T19:20:36.626Z -->

Overlap: PR #438 (card 025d5884, short card ids) changes src/main/actions/pane/queue.ts (its pane-pool import line and paneStart's entry building) and src/main/workers/session-requests.ts (run, landed, begin). This card changes queue.ts's import line, paneStart's queued answer, paneQueue and entries(), and session-requests.ts's queued() mapping, plus pane-pool.ts, worker-roster.ts, dispatch.ts and docs/workers. Different hunks except queue.ts's import line, which is a trivial merge. #437 touches no file of this card's.

<!-- comment 2026-11-28T19:42:07.958Z -->

Pull request #439 opened: pane queue says why each entry waits, not only the first https://github.com/naeemba/dashboard/pull/439

<!-- comment 2026-11-28T20:15:51.530Z -->

Review loop: converged, ready to merge. 2 rounds, 2 findings fixed, 0 rejected: 2ecce538 makes the workers popup refresh when a queued entry's reason changes on a drain that starts nothing (with a test); 3c8c48a6 rewraps the queue lines of the pane and board usage. CI green on the head commit. Nothing open.

<!-- comment 2026-11-28T20:22:28.863Z -->

Pull request #439 merged: pane queue says why each entry waits, not only the first https://github.com/naeemba/dashboard/pull/439
