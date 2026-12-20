---
id: 40fe0e2e-68f5-4025-8813-b90435c38efa
title: Flag a worker pane that has gone silent as stalled
column: Done
order: 340
priority: medium
parent: null
branch: flag-a-worker-pane-that-has-gone-silent-as
pullRequest: 415
createdAt: 2026-11-27T11:02:34.752Z
updatedAt: 2026-11-27T12:42:08.303Z
finishedAt: 2026-11-27T12:42:08.303Z
---

From the Vercel Board comparison (Vercel's 5-minute claim lease). Today a hung worker, for example one stuck on a test that never ends, sits in Doing and holds a pane-pool slot forever. Do: a heartbeat from what the app already sees (hook events, pty output, turn state); a worker running with no sign of life for N minutes (a setting, default 20) is shown as stalled in pane list/status and the workers popup, and main gets one notice. It keeps its slot and is never killed or released automatically; the user or main decides. Decision module (stalled or not, from the last signs) with a test; workers docs updated.

<!-- comment 2026-11-27T11:04:50.531Z -->

Report: docs/research/vercel-board-comparison.md (PR #409).

<!-- comment 2026-11-27T11:51:57.730Z -->

Main: card cfd56f18 (workers popup shows the queue) is in flight and edits chat-workers-view.ts, anchored-popup.ts and session-requests.ts. Build the stalled decision, its signals and pane list/status first; do the popup's stalled marker last, after cfd56f18 merges (merge origin/main in first).

<!-- comment 2026-11-27T12:06:34.339Z -->

Pull request #415 opened: Show a worker silent past a setting as stalled, and tell main once https://github.com/naeemba/dashboard/pull/415

<!-- comment 2026-11-27T12:34:23.872Z -->

Review loop on #415: floor-addressed after 2 rounds, 3 fix commits (87d56f33, b7a6c8f1, 666497cc), 0 rejected, nothing blocked on a person; final check accepted 666497cc. Marked ready for review. Not ready to merge: main moved after the loop's conflict check and #415 now conflicts on docs/settings/README.md and src/main/main.ts. CI was not waited on. Needs origin/main merged in, then pr wait 415. Popup stalled marker is the separate card 'Workers popup marks a stalled worker', not in this PR.

<!-- comment 2026-11-27T12:41:45.793Z -->

Merged origin/main (#414) into #415 as ff30416e: docs/settings/README.md and main.ts resolved keeping both sides (main.ts ~503 code lines). Fixed a merge bug the typecheck caught: the new Workers cap row (withWorkerCap) dropped workers.stallMinutes; it now keeps the other worker settings, with the test extended. pnpm check green; CI passed on ff30416e. Converged, ready to merge.

<!-- comment 2026-11-27T12:42:08.259Z -->

Pull request #415 merged: Show a worker silent past a setting as stalled, and tell main once https://github.com/naeemba/dashboard/pull/415
