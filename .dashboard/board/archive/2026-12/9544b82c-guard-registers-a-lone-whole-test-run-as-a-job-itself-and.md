---
id: 9544b82c-df7a-40fb-8dc3-bb233a8d45d8
title: Guard registers a lone whole test run as a job itself and answers 'registered jN'
column: Done
order: 448
priority: medium
parent: null
branch: guard-registers-a-lone-whole-test-run-as-a
pullRequest: 529
createdAt: 2026-12-03T10:45:12.408Z
updatedAt: 2026-12-03T12:59:29.938Z
finishedAt: 2026-12-03T12:59:29.938Z
---

Follow-up from e291fefd / PR #517 (research 5ba68c32 #3). When a refused Bash call is the whole run and nothing else (8 of 33 refusals in the 2.66 sweep), the heavy-run guard registers it with the job queue itself and refuses with 'registered jN, end your turn' instead of telling the agent to retype it as job run. Edit+run lines keep the plain refusal (registering would test code before the edit). Makes the hook async and talk to the app socket; that is the design question. Also: $V run $F through shell variables is still unseen by the guard.

<!-- comment 2026-12-03T12:03:39.141Z -->

Overlaps PR #525 (job run --wait, card 8492c47d, in Review): both rewrite heavyRunGuard and its refusal lines in src/main/workflow/heavy-runs.ts, and touch guard-program.ts, job-cli.ts, heavy-runs.test.ts, guard-program.test.ts and docs/jobs/{README,decisions,history}.md. #525 also adds a subagent branch (agent_id in the hook input) that this card must respect: a subagent's lone whole run registered by the guard still needs 'job run --wait' to get its result, not 'end your turn'. Best built on top of #525 once it merges.

<!-- comment 2026-12-03T12:38:30.037Z -->

Pull request #529 opened: Guard registers a lone whole run with the job queue itself https://github.com/naeemba/dashboard/pull/529

<!-- comment 2026-12-03T12:58:40.740Z -->

Review loop on #529: floor-addressed after 2 rounds, commits c920b3b9 and 07dd1e40, CI green on the head commit, mergeable. Converged, ready to merge. One nit left open below the floor: heavy-runs.ts:377 unregisteredRefusal runs a reason without a full stop into ' Once that is fixed'. Separately: subagents' 'job run --wait -- pnpm check' (j444, j445) fail at 0s because the installed app's job run lacks --wait until #525 ships.

<!-- comment 2026-12-03T12:59:29.902Z -->

Pull request #529 merged: Guard registers a lone whole run with the job queue itself https://github.com/naeemba/dashboard/pull/529
