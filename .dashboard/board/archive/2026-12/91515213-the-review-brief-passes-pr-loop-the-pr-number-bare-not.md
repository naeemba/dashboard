---
id: 91515213-6f90-40b9-bd65-762eccaabd90
title: The review brief passes pr-loop the PR number bare, not wrapped in quotes
column: Done
order: 557
priority: medium
parent: null
branch: the-review-brief-passes-pr-loop-the-pr-numb
pullRequest: 661
createdAt: 2026-12-19T19:03:19.280Z
updatedAt: 2026-12-19T20:18:38.374Z
finishedAt: 2026-12-19T20:18:38.374Z
---

src/main/ship/review.ts:200 loopArguments returns `"${pullRequest}"` for a plain review, so the brief says: args `"652"`. The agent passes those quotes through, and pr-loop.js (~/.claude/workflows/pr-loop.js:63) refuses anything but digits: 'pass the PR/MR number alone, got "\"652\""'. Every review today hit it (#649, #652, #653 and others) and filed feedback; each worker retried with the bare number. Make the plain case the bare number (`${pullRequest}`), keep the re-review JSON form, update the test that pins the brief text, and mark the feedback entries about it handled (feedback list / feedback handled).

<!-- comment 2026-12-19T19:11:19.207Z -->

Pull request #661 opened: Pass pr-loop the bare pull request number in the review brief https://github.com/naeemba/dashboard/pull/661

<!-- comment 2026-12-19T19:17:35.501Z -->

Review loop converged in 1 round with no findings; CI green on the head commit. Converged, ready to merge. Note: this review's own brief still passed args "661" quoted and pr-loop refused it once (installed app predates this fix); a rebuild picks the fix up.

<!-- comment 2026-12-19T20:18:38.292Z -->

Pull request #661 merged: Pass pr-loop the bare pull request number in the review brief https://github.com/naeemba/dashboard/pull/661
