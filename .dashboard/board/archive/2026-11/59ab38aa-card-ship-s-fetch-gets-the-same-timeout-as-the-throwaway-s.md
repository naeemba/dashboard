---
id: 59ab38aa-532c-484c-b3cf-07e1c6161689
title: Card ship's fetch gets the same timeout as the throwaway's
column: Done
order: 315
priority: medium
parent: null
branch: card-ship-s-fetch-gets-the-same-timeout-as
pullRequest: 387
createdAt: 2026-11-26T09:55:46.211Z
updatedAt: 2026-11-26T10:41:23.463Z
finishedAt: 2026-11-26T10:41:23.463Z
---

GitHub issue #381 (gh issue view 381); the PR body says Closes #381. src/main/ship/ship-flow.ts:52 runs the ship's git fetch with the project's queue held and no timeout, so a stalled connection blocks every later pane run --worktree, ship and review in that project. Give it the 60 s cap #378 gave the throwaway's fetch (fetchedBase in src/main/actions/worktree/make.ts); reuse that code rather than copying it.

<!-- comment 2026-11-26T10:05:52.945Z -->

Pull request #387 opened: Card ship's fetch gets the same timeout as the throwaway's https://github.com/naeemba/dashboard/pull/387

<!-- comment 2026-11-26T10:39:30.299Z -->

Converged, ready to merge. Review loop: 1 round, floor-addressed. Its one low finding (no test failed if the ship's 60 s cap was dropped) was fixed in c3bcfaa1: ship and worktree.make now share fetchBaseOnce, so make.test.ts's timeout assertion covers both. The final check accepted it. No conflicts; checks passed on c3bcfaa1.

<!-- comment 2026-11-26T10:41:23.442Z -->

Pull request #387 merged: Card ship's fetch gets the same timeout as the throwaway's https://github.com/naeemba/dashboard/pull/387
