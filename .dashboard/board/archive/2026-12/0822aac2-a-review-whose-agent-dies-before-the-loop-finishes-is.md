---
id: 0822aac2-531c-4315-a1d1-653389dc61c1
title: A review whose agent dies before the loop finishes is restarted once at re-review, then main is told
column: Done
order: 451
priority: medium
parent: null
branch: a-review-whose-agent-dies-before-the-loop-f
pullRequest: 532
createdAt: 2026-12-02T11:18:44.915Z
updatedAt: 2026-12-04T10:35:15.957Z
finishedAt: 2026-12-04T10:35:15.957Z
---

From research card 68d3fd2f. Lands after the card 'A whole test run in a subshell or through xargs goes to the job queue, and an agent's vitest runs two workers': without it the restart OOMs again.
On 2026-12-02 00:24 the ledger review's agent was OOM-killed; main wrote a resume prompt by hand 36s later. The app has every input: card, PR, pane, the ending (memoryEnding), and whether 'Review loop finished:' is on the PR (review-finished.ts). review-flow restarts a review whose agent ends uncleanly before that comment once, with startAt: "rereview" when the PR already carries the loop's threads, telling main 'restarted after <ending>'; a second unclean end in the same review stops and tells main.

<!-- comment 2026-12-04T10:21:16.038Z -->

Pull request #532 opened: Restart a review whose agent dies before its loop finishes, once, at re-review https://github.com/naeemba/dashboard/pull/532

<!-- comment 2026-12-04T10:33:56.851Z -->

Review loop converged in 2 rounds: round 1 posted 4 findings and all 4 were fixed in fe04f526 (only the loop's own threads now decide whether a restart begins at re-review; the test checks what the ended request answers; the kept mark has one name; the stop notice no longer claims too much when the forge could not say). The round 2 re-review resolved all 4 and found nothing new. CI is green on the head commit and nothing conflicts with main. Converged, ready to merge.

<!-- comment 2026-12-04T10:35:15.920Z -->

Pull request #532 merged: Restart a review whose agent dies before its loop finishes, once, at re-review https://github.com/naeemba/dashboard/pull/532
