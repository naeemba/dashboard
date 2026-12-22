---
id: 2b443fef-e7c6-44c3-a12a-12535e1a42c5
title: Deliver a worker's last message to main when its turn ends
column: Done
order: 16.756218905472636
priority: high
parent: null
branch: deliver-a-worker-s-last-message-to-main-whe
pullRequest: 519
createdAt: 2026-12-02T11:21:17.511Z
updatedAt: 2026-12-03T11:20:31.079Z
finishedAt: 2026-12-03T11:20:31.079Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #1: 41 ToolSearch select:SendMessage + 47 SendMessage in 41 sessions; every worker loads the deferred tool and retypes its summary to main. Want: when a pane started with 'report to main' ends its turn with no background work left, the app delivers its last message to main as a notice; the work-card skill's report step drops SendMessage. src/main/workers/stop-notices.ts.

<!-- comment 2026-12-03T10:48:29.495Z -->

Pull request #519 opened: Hand main a finished worker's last message as its report https://github.com/naeemba/dashboard/pull/519

<!-- comment 2026-12-03T11:10:14.254Z -->

Review loop: converged, ready to merge (floor-addressed, 2 rounds). Fix commits e5c3d6cc, 2a97f994; final check accepted 2a97f994. No threads open, nothing blocked on a person, no conflict with main. CI green on the head commit. Step 1 printed 'was ready'.

<!-- comment 2026-12-03T11:20:31.047Z -->

Pull request #519 merged: Hand main a finished worker's last message as its report https://github.com/naeemba/dashboard/pull/519
