---
id: 9ae559b4-26a1-4cf8-a8e9-39546b4865c0
title: Ship refusal names the uncommitted files, and research that writes files never runs in the main checkout
column: Done
order: 16.63681592039801
priority: high
parent: null
branch: ship-refusal-names-the-uncommitted-files-an
pullRequest: 441
createdAt: 2026-11-28T18:46:13.533Z
updatedAt: 2026-11-28T20:38:34.279Z
finishedAt: 2026-11-28T20:38:34.279Z
---

Retro 2026-11-28: five kamandsystem ships were refused at 15:03 with '2 uncommitted files — commit or stash them first' (src/main/ship/ship-flow.ts:48, uncommittedCount in ship.ts:156). The files were two review workers' untracked output (docs/research/...-round-2.md and a screenshot folder) in the main checkout; ships waited 10 minutes and main had to run git status to find out. ship.ts:153-155 records a deliberate choice of a count for the status bar: read it, and name the files (namedFiles in dirty-wait.ts) at least for a command or main, keeping the status bar short if that still matters. Also: the dispatch text (dispatch.ts mainPrompt, the pane start help) should tell main that research writing files takes --worktree, or ship should not be blocked by untracked files under docs/research; pick one and record it as a decision.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T19:58:00.615Z -->

Pull request #441 opened: An untracked file stops no ship, and a dirty-checkout refusal names its files https://github.com/naeemba/dashboard/pull/441

<!-- comment 2026-11-28T20:19:42.525Z -->

Review loop: floor-addressed after 2 rounds, CI green on head c6a5dc0d, no conflicts. R1 (f956ad0e) fixed 3 threads: the ship's own refused fast-forward is now logged with the files named via fastForwardFailure, and the ship still goes on from the remote. R2 (c6a5dc0d) corrected the catch comment. Open: one nit on ship-flow.ts:70 (the comment's refusal cases). Also only partly met: the user's 'one path for every fast-forward of the checkout'. The three doors share the failure text, but ship-flow.ts, fast-forward-checkout.ts and board-sync-git.ts each still run their own merge --ff-only, and no test catches a new door doing it another way. Ready to merge if that is accepted; otherwise one more fix to route the ship through fastForwardCheckout.

<!-- comment 2026-11-28T20:35:08.546Z -->

Converged, ready to merge. dca875ed: one merge --ff-only of a checkout in src/main (fastForwardWords in fast-forward-checkout.ts). The ship and pr land both call fastForwardCheckout (the ship skips the second fetch), and the board sync runs the same words through its blocking git. A test fails on a --ff-only anywhere else in src/main outside tests. A ship now fast-forwards whichever checkout is on the base branch, as pr land does, and logs one left behind with git's reason. The ship-flow.ts:70 nit is resolved. Re-review: 1 low (no test pinned behind), fixed in 48a85215. No threads open, CI green on 48a85215, pnpm check passes.

<!-- comment 2026-11-28T20:38:34.250Z -->

Pull request #441 merged: An untracked file stops no ship, and a dirty-checkout refusal names its files https://github.com/naeemba/dashboard/pull/441
