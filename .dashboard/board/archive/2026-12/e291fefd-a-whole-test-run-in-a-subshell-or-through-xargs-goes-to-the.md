---
id: e291fefd-e9fd-461a-a23a-168b0b3829ee
title: A whole test run in a subshell or through xargs goes to the job queue, and an agent's vitest runs two workers
column: Done
order: 16.751243781094526
priority: high
parent: null
branch: a-whole-test-run-in-a-subshell-or-through-x
pullRequest: 517
createdAt: 2026-12-02T11:18:17.937Z
updatedAt: 2026-12-03T11:20:29.560Z
finishedAt: 2026-12-03T11:20:29.560Z
---

From research card 68d3fd2f (2026-12-02 ledger OOMs). The heavy-run guard (src/main/workflow/heavy-runs.ts, startsHeavyRun) let these through, checked on the exact commands: '(pnpm exec vitest run 2>&1 | tail -8)', '(pnpm lint 2>&1 | tail -5); (pnpm exec vitest run 2>&1 | tail -8)', '(pnpm type-check 2>&1 | tail -5; echo TC=$?)' — a leading ( makes the program '(pnpm'; heavyParts already strips it, startsHeavyRun does not. And "rg -l x -g '*.test.ts' . | xargs npx vitest run" — xargs is no launcher. Add a test for each exact command. Also a false positive to keep in mind: 'V=$(ls -d .../node_modules/vitest)' is refused as a whole vitest run.
Second half: a targeted run is light by argv but not by memory — 'npx vitest run lib/journal' forked 9 workers at 400-450M and a 5-file run 4 at up to 877M, both OOM at the 4G cap. Set VITEST_MAX_WORKERS=2 in every agent scope's environment beside the NODE_OPTIONS heap (systemd-run --setenv, node-heap.ts); vitest 5 reads it. Job scopes do not set it. Jest has no such variable; out of scope.

<!-- comment 2026-12-02T11:23:24.529Z -->

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02), finding #3 on this guard: 33 whole-suite refusals in 17 sessions. 22 were an edit (python heredoc, sed, cat >) and a run on one line; the next call was the same line minus the run, as told. 7 were the run alone with 2+ folders (a whole run by wholeRun's design), 1 a bare whole run, 1 a false positive: V=./node_modules/.bin/vitest; F=src/…/public-quote.test.ts; $V run $F is one file the guard can't see through the variables. Registering via the hook's updatedInput is ruled out: rtk's rewrite already makes auto mode give 'no verdict' on 19 calls in 15 sessions. What works: when the call is the run and nothing else (8 of 33), heavyRunGuard registers it itself and refuses with 'registered jN, end your turn'; the 22 edit+run lines keep the refusal, since registering them would test code before the edit. src/main/workflow/heavy-runs.ts.

<!-- comment 2026-12-03T10:45:06.061Z -->

Pull request #517 opened: A whole test run in a subshell or through xargs goes to the job queue, and an agent's vitest runs two workers https://github.com/naeemba/dashboard/pull/517

<!-- comment 2026-12-03T11:17:21.862Z -->

Review loop converged after 3 rounds, ready to merge. CI passed on ddebd4aa. Two changes from what the card asked for: (1) a vitest run fed by xargs is refused with a request for its files instead of going to the job queue, because the gate cannot see the files xargs passes; a typechecker behind xargs still goes to the queue. (2) An agent scope gets VITEST_MAX_WORKERS of one per 2G of its memory cap instead of a fixed 2, which is still 2 at the 4G cap. Nothing left open.

<!-- comment 2026-12-03T11:20:29.525Z -->

Pull request #517 merged: A whole test run in a subshell or through xargs goes to the job queue, and an agent's vitest runs two workers https://github.com/naeemba/dashboard/pull/517
