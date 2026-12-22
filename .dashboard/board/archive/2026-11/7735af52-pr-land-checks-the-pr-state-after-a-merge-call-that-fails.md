---
id: 7735af52-8218-4d96-a417-97faeb7fa0ec
title: pr land checks the PR state after a merge call that fails
column: Done
order: 635
priority: low
parent: null
branch: pr-land-checks-the-pr-state-after-a-merge-c
pullRequest: 304
createdAt: 2026-11-16T10:30:46.834Z
updatedAt: 2026-11-16T11:50:10.052Z
finishedAt: 2026-11-16T11:50:10.052Z
---

Seen 2026-11-16: `pr land 301` printed 'gh refused to merge 301 ...: Post https://api.github.com/graphql: unexpected EOF', but the PR had merged. The merge went through and only the response was lost. When gh pr merge fails, read the PR's state: if it is MERGED at the noted head commit, report merged. Otherwise retry once on an API/network error, and refuse on a real refusal. Test the decision. Do not bump the version.

<!-- comment 2026-11-16T11:31:14.390Z -->

From main-dashboard: build the fix at the root, with a test for the decision. Tests must be Windows-safe (path.join, or a win32 guard). Run pnpm test, typecheck and lint. If the card references a GitHub issue, the PR says 'Closes #N'. Do not bump the version.

<!-- comment 2026-11-16T11:35:45.295Z -->

Pull request #304 opened: pr land reads a failed merge back from the pull request https://github.com/naeemba/dashboard/pull/304

<!-- comment 2026-11-16T11:49:04.356Z -->

Review loop: converged, ready to merge. 1 round. Merged main in (0ebaf210, card file conflict resolved). Review posted 4 low/nit findings, all fixed in f60ba050 (5s pause before retries, network-error wording on lost answers, exported isNetworkError with table test, constant moved). Nothing left open; CI 5/5 passed on f60ba050. Final fix commit had no re-review round.

<!-- comment 2026-11-16T11:50:10.025Z -->

Pull request #304 merged: pr land reads a failed merge back from the pull request https://github.com/naeemba/dashboard/pull/304
