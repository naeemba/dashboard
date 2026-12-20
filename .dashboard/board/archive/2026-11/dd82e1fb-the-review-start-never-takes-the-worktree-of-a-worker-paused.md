---
id: dd82e1fb-656e-4e5d-b317-3c042ada870a
title: The review start never takes the worktree of a worker paused on its own checks
column: Done
order: 358
priority: urgent
parent: null
branch: the-review-start-never-takes-the-worktree-o
pullRequest: 434
createdAt: 2026-11-28T09:30:06.800Z
updatedAt: 2026-11-28T10:25:44.902Z
finishedAt: 2026-11-28T10:25:44.902Z
---

Night retro 2026-11-28, new-crm: four times (03:10, 04:22, 06:44, 08:12 UTC; the 'terminal N exited (code 1)' lines in the app log) the app's review start swapped out a worker that had ended its turn waiting on its own background gates: killed 12 s after starting backoffice gates, while reading gate output, 2 s after gates finished, and once with 6 fix commits not yet pushed. Each replacement re-ran pr-loop (42, 10, 11, 13 min). Cause: agentWorksIn (src/main/panes/slot-panes.ts:95) reads only the pane's screen (workerScreens().working / agentsAtWork) and ignores the paused state pane list shows ('paused, waiting on 1 background task', isPaused in src/shared/workers/worker-roster.ts). Wanted: a worker paused on its own background work counts as working for the review sweep (and any other caller of agentWorksIn that takes a worktree or pane away), up to the existing pause ceiling (PAUSE_CEILING_MS in src/shared/workers/done-report.ts) so a dead pause does not block forever. Test the decision. Lands after #431 (card caacc908), which also edits review-flow.ts.

<!-- comment 2026-11-28T09:57:06.633Z -->

Overlap: card 2fc8d59f (A worker or main turn that ends on an API error is resumed by the app, branch a-worker-or-main-turn-that-ends-on-an-api-e, no PR yet) edits src/main/workers/session-requests.ts, including notify(). This card's plan touches the same file: the states map records when a pause began, and a new answer says whether a pane is paused within PAUSE_CEILING_MS, read by agentWorksIn in src/main/panes/slot-panes.ts (wired in src/main/main.ts). Expected conflict is small (adjacent lines in notify), not the same logic.

<!-- comment 2026-11-28T10:05:56.743Z -->

Pull request #434 opened: The review sweep never takes the worktree of a worker paused on its own checks https://github.com/naeemba/dashboard/pull/434

<!-- comment 2026-11-28T10:25:13.935Z -->

Review loop on #434: converged, ready to merge. 1 round, floor-addressed at low; 2 findings fixed (33de3f24, c8aff46a): a decision entry saying a paused worker holds its worktree up to PAUSE_CEILING_MS even when holdsSlot frees its slot for a CI-only pause, and the slot-panes test stub now checks the pane id. Nothing rejected or left open, no conflicts, CI green on the head commit.

<!-- comment 2026-11-28T10:25:44.864Z -->

Pull request #434 merged: The review sweep never takes the worktree of a worker paused on its own checks https://github.com/naeemba/dashboard/pull/434
