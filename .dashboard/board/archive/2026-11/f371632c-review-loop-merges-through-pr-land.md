---
id: f371632c-df1a-4034-a284-836cbff09ea8
title: Review loop merges through pr land
column: Done
order: 263
priority: medium
parent: null
branch: review-loop-merges-through-pr-land
pullRequest: 323
createdAt: 2026-11-17T13:49:35.346Z
updatedAt: 2026-11-17T14:10:27.320Z
finishedAt: 2026-11-17T14:10:27.320Z
---

When review.autoMerge is on, reviewPrompt in src/main/ship/review.ts tells the review worker to wait on CI by hand and run gh pr merge --match-head-commit itself (line ~153). It should run the app's pr land instead, so reviews get its retries on network errors and its check of the PR state after a failed merge call (#304; #301 reported failure though it had merged). Keep autoMerge off behaviour unchanged (stop at green, report). The review loop serves every project: change only the merge step. Update the ship docs. Approved by the user 2026-11-17.

<!-- comment 2026-11-17T13:55:06.832Z -->

Pull request #323 opened: Review with merging on lands through pr land https://github.com/naeemba/dashboard/pull/323

<!-- comment 2026-11-17T14:07:28.766Z -->

Review loop on #323: converged, ready to merge. 1 round; one low finding fixed in 1fa8e447 (merge-on prompt reruns a land that prints 'nothing is merged, run it again', with a test). Card file dropped from the diff and main merged in. CI: 5/5 checks passed on head 1fa8e447. Nothing open.

<!-- comment 2026-11-17T14:10:27.301Z -->

Pull request #323 merged: Review with merging on lands through pr land https://github.com/naeemba/dashboard/pull/323
