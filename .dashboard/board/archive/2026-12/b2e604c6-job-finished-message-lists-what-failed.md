---
id: b2e604c6-64e7-40ab-8343-4533c063f43d
title: Job-finished message lists what failed
column: Done
order: 16.746268656716417
priority: high
parent: null
branch: job-finished-message-lists-what-failed
pullRequest: 518
createdAt: 2026-12-02T11:21:31.294Z
updatedAt: 2026-12-03T10:58:31.202Z
finishedAt: 2026-12-03T10:58:31.202Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #2: 26 greps of ~/.config/Dashboard/jobs/jN.log in 12 sessions (grep ^FAIL, grep -c 'error TS', grep -B4 ' error '), because a failing run's last lines are its summary. Want: the message leads with a capped Failed block pulled from the log (jest/vitest FAIL file lines, tsc error TSnnnn count and first few, eslint error lines), then the tail. src/shared/jobs/job-result.ts, src/main/jobs/job-runner.ts.

<!-- comment 2026-12-03T10:45:53.431Z -->

Pull request #518 opened: Lead a job's result with what its log says failed https://github.com/naeemba/dashboard/pull/518

<!-- comment 2026-12-03T10:57:06.140Z -->

Review loop converged in 2 rounds, ready to merge. Round 1: 3 findings, all fixed in b1ad1855 (each failing test file named once, singular count for one failure, a test for the runner's failing-log read). Round 2 re-review: 0 unresolved. CI green on the head commit.

<!-- comment 2026-12-03T10:58:31.164Z -->

Pull request #518 merged: Lead a job's result with what its log says failed https://github.com/naeemba/dashboard/pull/518
