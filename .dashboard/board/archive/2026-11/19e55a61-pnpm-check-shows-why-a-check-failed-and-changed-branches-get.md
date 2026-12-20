---
id: 19e55a61-8a05-460d-8cf4-d4b47a403811
title: pnpm check shows why a check failed, and changed branches get a coverage line
column: Done
order: 286
priority: medium
parent: null
branch: pnpm-check-shows-why-a-check-failed-and-cha
pullRequest: 351
createdAt: 2026-11-24T10:58:39.431Z
updatedAt: 2026-11-24T11:45:45.782Z
finishedAt: 2026-11-24T11:45:45.782Z
---

Retro 2026-11-24: after a FAIL, workers grepped check.log 7 times and one re-ran pnpm lint. scripts/check.mjs's summary prints the first few failure lines under each FAIL (the failing test names, the tsc errors, the eslint lines). Also 4 of 21 pr-loop findings were new branches with no test (workflow-rule-2): add a coverage report of the files changed against main, in CI or as a fourth check, if it stays cheap; say in the PR if it is not.

<!-- comment 2026-11-24T11:11:34.054Z -->

Pull request #351 opened: pnpm check shows why a check failed, and a coverage line for the change https://github.com/naeemba/dashboard/pull/351

<!-- comment 2026-11-24T11:38:12.268Z -->

Review loop converged in 3 rounds (6d27c8cb, 22bd366e), with no open threads. Windows CI then failed on backslash paths; 8a371246 fixes that and pnpm check passes locally. Still open: the PR now conflicts with main, so CI has not run on 8a371246. Resolve the conflict, then let CI run before merging.

<!-- comment 2026-11-24T11:45:45.764Z -->

Pull request #351 merged: pnpm check shows why a check failed, and a coverage line for the change https://github.com/naeemba/dashboard/pull/351
