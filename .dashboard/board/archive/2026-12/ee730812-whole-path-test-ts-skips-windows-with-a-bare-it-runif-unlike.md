---
id: ee730812-33fa-47f9-8570-4320d1a4fc5e
title: whole-path.test.ts skips Windows with a bare it.runIf, unlike its heavy-runs twin
column: Done
order: 716
priority: low
parent: null
branch: whole-path-test-ts-skips-windows-with-a-bar
pullRequest: 710
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-20T18:48:25.408Z
updatedAt: 2026-12-22T12:48:27.897Z
finishedAt: 2026-12-22T12:47:57.688Z
---

[low] [out-of-scope] src/main/app/whole-path.test.ts:16 skips Windows with a bare it.runIf(process.platform !== 'win32'), with its reason in a comment. #673 gave the heavy-runs /home test, which has the same twin shape, the name posixRootsOnly. workflow-rule-6 doesn't say which form is right, and the grep for skipIf(process.platform === 'win32' misses this spelling, so the next test can copy it. Decide in the rule, then fix whichever file disagrees. Issue: https://github.com/naeemba/dashboard/issues/674 Review: https://github.com/naeemba/dashboard/pull/673#discussion_r4994465142

<!-- comment 2026-12-22T12:38:50.041Z -->

Pull request #710 opened: Skip Windows in whole-path.test.ts through posixDriveLettersOnly https://github.com/naeemba/dashboard/pull/710

<!-- comment 2026-12-22T12:39:27.722Z -->

Pull request #710 opened: Skip Windows in whole-path.test.ts through posixDriveLettersOnly https://github.com/naeemba/dashboard/pull/710

<!-- comment 2026-12-22T12:46:48.185Z -->

Review loop converged in 1 round, ready to merge. One out-of-scope nit (eslint selectors to hold workflow-rule-6 skip spellings) left open, tracked in #712. No loop commits; CI green on the head commit.

<!-- comment 2026-12-22T12:47:57.127Z -->

Pull request #710 merged: Skip Windows in whole-path.test.ts through posixDriveLettersOnly https://github.com/naeemba/dashboard/pull/710

<!-- comment 2026-12-22T12:48:27.817Z -->

Pull request #710 merged: Skip Windows in whole-path.test.ts through posixDriveLettersOnly https://github.com/naeemba/dashboard/pull/710
