---
id: ee730812-33fa-47f9-8570-4320d1a4fc5e
title: whole-path.test.ts skips Windows with a bare it.runIf, unlike its heavy-runs twin
column: Backlog
order: 13
priority: low
parent: null
createdAt: 2026-12-20T18:48:25.408Z
updatedAt: 2026-12-20T18:48:25.408Z
---

[low] [out-of-scope] src/main/app/whole-path.test.ts:16 skips Windows with a bare it.runIf(process.platform !== 'win32'), with its reason in a comment. #673 gave the heavy-runs /home test, which has the same twin shape, the name posixRootsOnly. workflow-rule-6 doesn't say which form is right, and the grep for skipIf(process.platform === 'win32' misses this spelling, so the next test can copy it. Decide in the rule, then fix whichever file disagrees. Issue: https://github.com/naeemba/dashboard/issues/674 Review: https://github.com/naeemba/dashboard/pull/673#discussion_r4994465142
