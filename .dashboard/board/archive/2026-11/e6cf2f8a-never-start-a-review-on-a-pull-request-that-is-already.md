---
id: e6cf2f8a-1dbd-45fb-b889-ffcc62792a94
title: Never start a review on a pull request that is already merged or closed
column: Done
order: 16.681592039800996
priority: high
parent: null
branch: never-start-a-review-on-a-pull-request-that
pullRequest: 487
createdAt: 2026-11-29T20:47:30.589Z
updatedAt: 2026-11-29T23:56:14.890Z
finishedAt: 2026-11-29T23:56:14.890Z
---

Found in the 2.62.0 retro (2026-11-30). new-crm: pr land merged #1353 at 19:58:06 and at 19:58:34 the app typed 'Review pull request #1353. It came from card 71862d84...' into a pane; the fresh session ran gh pr ready --undo on a merged PR, posted 'Review loop finished: stopped - pull request already merged' on the PR and the card, and main had to clear its report. A full review loop had already run on that PR at 19:03, so also find which event started a second one (a merge-from-main push?). Ask: every path that starts a review (sweep, board review, a move into Review, the MCP tool) checks the PR's state at start time and starts nothing for MERGED or CLOSED. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T21:00:37.798Z -->

PR #487. Second review on new-crm #1353: a merge-from-main commit (19:37:27) after the loop's finish comment (19:36:09) made reviewFinished false; the worker pane freed at 19:58:04 and the sweep started a review at 19:58:30, after the 19:58:06 merge, while the card sat in Review until 19:59:14. Every door (sweep, board review, MCP board_review, keys/IPC, pane queue, follow's nested start) ends in review-flow.ts review; the forge check is there, before the swap, and a test pins the swap behind it. No per-door copies existed.

<!-- comment 2026-11-29T21:01:14.864Z -->

Pull request #487 opened: Never start a review on a pull request that is already merged or closed https://github.com/naeemba/dashboard/pull/487

<!-- comment 2026-11-29T23:54:32.387Z -->

Review loop on #487: converged, ready to merge. 2 rounds (floor-addressed at low), 3 fixes, none rejected: 57167cd3 a merge reads as seen only when it merges the base and leaves the branch's diff unchanged; fe6b06d7 cleanMerge diffs with -U0 so a nearby main change still reads as seen; 8f111db3 rename addedLines. Final check accepted both floor commits. No conflicts, nothing open. CI passed on 8f111db3. Step 1 printed 'was ready'.

<!-- comment 2026-11-29T23:56:14.862Z -->

Pull request #487 merged: Never start a review on a pull request that is already merged or closed https://github.com/naeemba/dashboard/pull/487
