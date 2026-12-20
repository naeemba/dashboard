---
id: 11097e67-21ee-4dea-a586-8d09b48614ed
title: release.sh checks for a running app before it updates the checkout
column: Done
order: 269
priority: medium
parent: null
branch: release-sh-checks-for-a-running-app-before
pullRequest: 333
createdAt: 2026-11-18T12:31:34.175Z
updatedAt: 2026-11-18T12:41:27.583Z
finishedAt: 2026-11-18T12:41:27.583Z
---

scripts/release.sh, after the release is out (around line 107): git merge --ff-only origin/main, then pnpm install --frozen-lockfile, tsc, eslint, test, and only then scripts/rebuild.sh, whose first step is node scripts/no-running-app.mjs. So someone running a dev Dashboard out of this checkout (a contributor, or any version other than the installed build) has its source and node_modules rewritten under it before the check stops the script. Run node scripts/no-running-app.mjs before the merge, stopping with the same --resume hint as the rest of this stage. Keep the install: tsc, eslint and test after it need node_modules, so do not delete it. Keep rebuild.sh's own check (it runs alone too). Docs: docs/workflow (or wherever release.sh is described) and its history line.

<!-- comment 2026-11-18T12:34:08.893Z -->

Pull request #333 opened: release.sh checks for a running app before it updates the checkout https://github.com/naeemba/dashboard/pull/333

<!-- comment 2026-11-18T12:39:26.851Z -->

Review loop on PR #333 converged in 1 round with no findings and no commits; no conflict with main. CI 5/5 passed on head 5a66eedf. Converged, ready to merge.

<!-- comment 2026-11-18T12:41:27.565Z -->

Pull request #333 merged: release.sh checks for a running app before it updates the checkout https://github.com/naeemba/dashboard/pull/333
