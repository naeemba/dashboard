---
id: 5e0b8150-35d6-473a-9c13-24b09fc9e805
title: Three tests skip Windows with a bare it.skipIf instead of a windows-skips name
column: Done
order: 574
priority: low
parent: null
branch: three-tests-skip-windows-with-a-bare-it-ski
pullRequest: 673
createdAt: 2026-12-20T14:09:17.333Z
updatedAt: 2026-12-20T18:56:00.949Z
finishedAt: 2026-12-20T18:56:00.949Z
---

Tests at src/main/app/git.test.ts:66, src/main/workflow/heavy-runs.test.ts:118 and :132 skip Windows with a bare it.skipIf(process.platform === 'win32'). workflow-rule-6 says to use a named export from src/main/testing/windows-skips.ts: posixCommandsOnly for git.test.ts:66, and a new export for the heavy-runs path cases. The cost is that the next test copies the bare form; #670 did, after a review pointed at git.test.ts:66 as the precedent. Issue: https://github.com/naeemba/dashboard/issues/671 Review: https://github.com/naeemba/dashboard/pull/670#discussion_r4993326764

<!-- comment 2026-12-20T18:45:01.524Z -->

Pull request #673 opened: Skip Windows through windows-skips names in the last bare skipIf tests https://github.com/naeemba/dashboard/pull/673

<!-- comment 2026-12-20T18:55:23.305Z -->

Review loop converged in 1 round, ready to merge. Fixed 3 findings, rejected none: workflow-rule-6 now states the posixRootsOnly condition (031143c78), the posixRootsOnly comment gives the right reason (25e7b5829), and a docs paragraph is rewrapped (ebf13e41c). CI passed on the head commit. Nothing is left open; whole-path.test.ts:16 is tracked in #674.

<!-- comment 2026-12-20T18:56:00.886Z -->

Pull request #673 merged: Skip Windows through windows-skips names in the last bare skipIf tests https://github.com/naeemba/dashboard/pull/673
