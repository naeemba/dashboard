---
id: 5e0b8150-35d6-473a-9c13-24b09fc9e805
title: Three tests skip Windows with a bare it.skipIf instead of a windows-skips name
column: Doing
order: 3
priority: low
parent: null
branch: three-tests-skip-windows-with-a-bare-it-ski
createdAt: 2026-12-20T14:09:17.333Z
updatedAt: 2026-12-20T18:41:20.267Z
---

Tests at src/main/app/git.test.ts:66, src/main/workflow/heavy-runs.test.ts:118 and :132 skip Windows with a bare it.skipIf(process.platform === 'win32'). workflow-rule-6 says to use a named export from src/main/testing/windows-skips.ts: posixCommandsOnly for git.test.ts:66, and a new export for the heavy-runs path cases. The cost is that the next test copies the bare form; #670 did, after a review pointed at git.test.ts:66 as the precedent. Issue: https://github.com/naeemba/dashboard/issues/671 Review: https://github.com/naeemba/dashboard/pull/670#discussion_r4993326764
