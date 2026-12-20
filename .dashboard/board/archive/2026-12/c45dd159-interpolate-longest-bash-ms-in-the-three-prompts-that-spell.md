---
id: c45dd159-0216-43e8-b1f0-d96b7083f80f
title: Interpolate LONGEST_BASH_MS in the three prompts that spell out 600000
column: Done
order: 456
priority: low
parent: null
branch: interpolate-longest-bash-ms-in-the-three-pr
pullRequest: 539
createdAt: 2026-12-03T11:58:57.655Z
updatedAt: 2026-12-04T12:12:17.104Z
finishedAt: 2026-12-04T12:12:17.104Z
---

The Bash tool's 10-minute ceiling is now a constant, LONGEST_BASH_MS in src/main/jobs/job-cli.ts, but src/main/workers/session-cli.ts:129, src/main/board/board-usage.ts:29 and src/main/workers/dispatch.ts:170 still write 600000 ms by hand. If the ceiling changes, the job run --wait cap follows the constant while those prompts keep telling agents 600000. Issue: https://github.com/naeemba/dashboard/issues/526 Review: https://github.com/naeemba/dashboard/pull/525#discussion_r4784313703

<!-- comment 2026-12-04T12:00:17.004Z -->

Pull request #539 opened: Prompts read the Bash ceiling from LONGEST_BASH_MS https://github.com/naeemba/dashboard/pull/539

<!-- comment 2026-12-04T12:11:08.815Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed. One nit fixed in 119a45d1: test titles in dispatch.test.ts and board-cli.test.ts now name the longest Bash timeout instead of 'ten minutes'. Merged main in (dbda4fb2); it went through with no hand resolution. CI passed on the head commit. Nothing left open.

<!-- comment 2026-12-04T12:12:17.032Z -->

Pull request #539 merged: Prompts read the Bash ceiling from LONGEST_BASH_MS https://github.com/naeemba/dashboard/pull/539
