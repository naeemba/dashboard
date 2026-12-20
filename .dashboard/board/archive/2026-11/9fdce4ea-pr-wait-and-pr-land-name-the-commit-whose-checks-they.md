---
id: 9fdce4ea-1179-4314-92a8-c280ca2e6121
title: pr wait and pr land name the commit whose checks they actually watched
column: Done
order: 361
priority: urgent
parent: null
branch: pr-wait-and-pr-land-name-the-commit-whose-c
pullRequest: 437
createdAt: 2026-11-28T18:46:00.003Z
updatedAt: 2026-11-28T19:58:32.584Z
finishedAt: 2026-11-28T19:58:32.584Z
---

Retro 2026-11-28 (kamandsystem #72): checksPassed in src/main/command/pull-request-cli.ts:133 notes the head (725bf5f), then runs gh pr checks --watch, which follows the pull request's current head. A second loop pushed e6a9db4 at 17:05; the wait printed 'checks passed on 725bf5f' although 725bf5f's check job failed at 16:47. Wanted: after the watch, read the head again; if it moved, wait on the new head and name the commit that passed (or say the head moved and which commit failed). pr land shares checksPassed and must merge only the commit whose checks passed. Siblings found: pr land (same function); the pane status glyph checksPassed in src/main/board/pull-request-status.ts:30 reads the rollup, check whether it has the same head question; ci-wait slot give-back around the wait.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T19:11:06.549Z -->

PR #437. Fixed once in checksPassed (pull-request-cli.ts), the one path for pr wait, pr land and every door (program; MCP tools point to it): head re-read after the watch, a moved head waited on from the start and named. Siblings: board/pull-request-status.ts checksPassed left as is (single gh pr list snapshot, rollup and head from one answer); CI slot give-back still per watch, a restart reclaims then gives back (rare; changing it would cross workers-decision-11).

<!-- comment 2026-11-28T19:11:30.258Z -->

Pull request #437 opened: pr wait and pr land name the commit whose checks they watched https://github.com/naeemba/dashboard/pull/437

<!-- comment 2026-11-28T19:58:15.535Z -->

Review loop on #437: converged, ready to merge. 1 round, floor-addressed (floor low). 4 low/nit findings fixed in a63e05c6, 85bcbc12, 7ec60b64, a24e278a: the docs/ship README CI wait now says pr wait/pr land; the usage line is rewrapped and quotes the full moved-head line; the land tests are regrouped under landPullRequest; a new test covers a head that moves twice. None rejected, nothing open, no conflicts. CI passed on the head commit. Step 1 printed 'was ready', so the PR is marked ready again.

<!-- comment 2026-11-28T19:58:32.552Z -->

Pull request #437 merged: pr wait and pr land name the commit whose checks they watched https://github.com/naeemba/dashboard/pull/437
