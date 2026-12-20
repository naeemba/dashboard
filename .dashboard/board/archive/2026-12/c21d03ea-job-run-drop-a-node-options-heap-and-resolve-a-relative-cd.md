---
id: c21d03ea-6f31-4913-a0ec-636db5df334f
title: "job run: drop a NODE_OPTIONS heap, and resolve a relative cd from the worktree root"
column: Done
order: 441
priority: medium
parent: null
branch: job-run-drop-a-node-options-heap-and-resolv
pullRequest: 520
createdAt: 2026-12-02T11:22:37.520Z
updatedAt: 2026-12-03T11:42:32.188Z
finishedAt: 2026-12-03T11:42:32.188Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #4: 8 job run refusals in 6 sessions; 4 for a NODE_OPTIONS heap (export NODE_OPTIONS=--max-old-space-size=6144 && …, NODE_OPTIONS=--max-old-space-size=12288 tsc): accept and drop it, the app's heap applies. 3 more for npm ci / pnpm install chained before the checks in a fresh worktree. Separately 3 jobs failed 'job run starts in <worktree>/backoffice … where its cd finds no …' after registering cd backend from a subfolder: try the cd against the worktree root. src/main/actions/job/job-queue.ts.

<!-- comment 2026-12-03T11:30:30.746Z -->

Pull request #520 opened: job run drops a NODE_OPTIONS heap, and tries a cd from the worktree's top https://github.com/naeemba/dashboard/pull/520

<!-- comment 2026-12-03T11:41:22.518Z -->

Review loop: converged, ready to merge. 2 rounds. Round 1 found 3 issues and fixed all 3 in 0826fbf8: the job no longer prints a false 'rest of the line dropped' note when only a NODE_OPTIONS heap was left out, and two comments are fixed. The round 2 re-review found nothing open. No conflicts with main. CI passed on the head commit.

<!-- comment 2026-12-03T11:42:32.155Z -->

Pull request #520 merged: job run drops a NODE_OPTIONS heap, and tries a cd from the worktree's top https://github.com/naeemba/dashboard/pull/520
