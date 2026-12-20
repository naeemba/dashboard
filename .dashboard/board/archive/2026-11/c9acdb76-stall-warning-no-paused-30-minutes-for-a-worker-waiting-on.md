---
id: c9acdb76-04ab-44f9-94fd-a733e83fc43d
title: "Stall warning: no 'paused 30 minutes' for a worker waiting on CI"
column: Done
order: 408
priority: medium
parent: null
branch: stall-warning-no-paused-30-minutes-for-a-wo
pullRequest: 490
createdAt: 2026-11-29T20:47:50.758Z
updatedAt: 2026-11-30T09:15:23.737Z
finishedAt: 2026-11-30T09:15:23.737Z
---

Found in the 2.62.0 retro (2026-11-30). new-crm main was told twice (11:12, 12:09 on 2026-11-29) that a worker was paused 30 minutes without a report: 'waiting on 1 background task... CI is running on the ready PR; I'll report when it finishes'. Both times CI was only queued behind the one self-hosted runner. A worktree named stall-warning-ignores-a-worker-waiting-on-i exists in this repository's worktrees folder: check what it holds first. Ask: a pane whose background task is pr wait (or pr land) on a PR whose checks are queued or running is not stalled; if anything is said, it carries the CI state. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T22:45:42.053Z -->

Another case, 2026-11-30 ~22:40 UTC: pane 2:2 (#487) reported 'stalled, silent 59 minutes, Bash running 84 minutes' while its review loop's subagents were live (a pnpm check had started 16 s before I looked). A pane whose background review workflow is still running agents is not stalled either.

<!-- comment 2026-11-30T08:34:22.544Z -->

Pull request #490 opened: A pause only on the worker's own CI waits has no 30-minute ceiling https://github.com/naeemba/dashboard/pull/490

<!-- comment 2026-11-30T08:34:31.597Z -->

PR #490. Sibling places: holdsSlot (slot), pausedAtWork (review sweep, pane folder), the pause notice gate; all now read pausedOnlyOnCi. One stop-notice door (stopNotices notice port); the stall sweep never sees a paused worker. Comment case (2:2, #487): every Claude session on the machine wrote nothing 21:47-22:44 UTC; its subagent sat 3558 s in the board guard --wait PreToolUse hook (past its 600 s timeout), so the stall notice was accurate. Its 'Bash running 84 minutes' named a stale subagent call from 21:16 whose end hook never arrived: follow-up, not fixed here.

<!-- comment 2026-11-30T09:13:57.576Z -->

Review loop on #490: converged, ready to merge. 2 rounds, 5 findings fixed, 0 rejected (48da1609 pause notice reads only pausedOnlyOnCi; 59becac6/2ecdbe26/14892a27 stale pausedAtWork comments, recheck guard tests, recheck no longer skips a held pause notice so no spurious 'paused 30 minutes' right after a CI resume). Final check verified 3/3. No conflicts, CI green on head. Card scope and design unchanged.

<!-- comment 2026-11-30T09:15:23.712Z -->

Pull request #490 merged: A pause only on the worker's own CI waits has no 30-minute ceiling https://github.com/naeemba/dashboard/pull/490
