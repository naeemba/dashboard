---
id: 9cdd713e-920f-474e-bfd3-4cef952c94eb
title: Workers popup marks a stalled worker
column: Done
order: 663
priority: low
parent: null
branch: workers-popup-marks-a-stalled-worker
pullRequest: 418
createdAt: 2026-11-27T12:04:49.878Z
updatedAt: 2026-11-27T13:28:34.940Z
finishedAt: 2026-11-27T13:28:34.940Z
---

Follow-up to 40fe0e2e (workers-decision-13): pane list/status already say 'stalled, silent N minutes'. Add 'stalled' to WorkerStatus in worker-roster.ts and show it in the workers popup row. Start after #414 (popup queue) and the stalled-worker PR both merge.

<!-- comment 2026-11-27T12:52:34.174Z -->

Pull request #418 opened: Mark a stalled worker in the workers popup https://github.com/naeemba/dashboard/pull/418

<!-- comment 2026-11-27T13:27:04.387Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed at low): round 1 fixed 3 threads, round 2 moved the sweep's redraw decision into stallRedraws() in workers/stall.ts with a test, and reworded a chat-workers-view comment. Commits bd6fff74, e2079c2a, 59c8fe31; final check accepted all. No threads open, no conflicts, CI passed on the head commit.

<!-- comment 2026-11-27T13:28:34.908Z -->

Pull request #418 merged: Mark a stalled worker in the workers popup https://github.com/naeemba/dashboard/pull/418
