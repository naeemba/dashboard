---
id: fb8e30be-c445-4464-86b2-dd654c137605
title: Drop unused action exports and correct actions-decision-3
column: Done
order: 387
priority: low
parent: null
branch: drop-unused-action-exports-and-correct-acti
pullRequest: 468
createdAt: 2026-11-28T21:37:31.136Z
updatedAt: 2026-11-29T02:16:33.996Z
finishedAt: 2026-11-29T02:16:33.996Z
---

Whole-app review 2026-11-29.
Problem: `rg -w` over src/ finds paneDispatchInput (dispatch.ts:76), paneOpenInput (open.ts:33), reportsTurns (send.ts:43), reapedText (reap.ts:34) and DRAIN_EVERY_MS (queue.ts:254) only in their own files. startPane (dispatch.ts:91) is called only by paneDispatch's run in the same file, plus a string in bypasses.test.ts. docs/actions/decisions.md:32 (actions-decision-3) still says 'Main calls its run, startPane, directly; the action and its parser wait for a door', but every door now goes through dispatch.call (pane-starts.test.ts pins it). actions-decision-4 replaced only the 'when a change touches them' clause.
What happens: a reader trusting actions-decision-3 hunts for a direct startPane caller that no longer exists. Each stray export invites a new door to call the parser or run without bind, skipping wholeCardIds and the refusal path.
Root fix: drop `export` from all six. bypasses.test.ts's 'startPane(' count of 2 in dispatch.ts is unchanged. Add a note to actions-decision-3, in the style of its existing 'replaced by actions-decision-4' line, that pane.dispatch now has doors through dispatch.call and nothing outside the action calls startPane. docs/workers/decisions.md:569 stays correct.
Deleted: six `export` keywords.
Guard: typecheck and lint (unused non-exported symbols would be flagged).
Files: src/main/actions/pane/dispatch.ts, src/main/actions/pane/open.ts, src/main/actions/pane/send.ts, src/main/actions/pane/reap.ts, src/main/actions/pane/queue.ts, docs/actions/decisions.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:26:45.482Z -->

Overlap: PR #467 (Move pane-input.ts to actions/input.ts) touches dispatch.ts, open.ts, queue.ts and send.ts too, but only their import line from './pane-input'. This card changes the `export` keywords on lines 33-254, so the two should merge cleanly. No other card or PR touches docs/actions/decisions.md or reap.ts.

<!-- comment 2026-11-29T01:41:32.993Z -->

Pull request #468 opened: Unexport the action symbols nothing else names, and guard against new ones https://github.com/naeemba/dashboard/pull/468

<!-- comment 2026-11-29T02:07:18.067Z -->

Review loop: 1 round, floor-addressed. It fixed one low thread with ed759596, a 2026-11-29 docs/actions/history.md line about the unexported action symbols and the exports.test.ts guard. Merging main conflicted in docs/actions/README.md, resolved as dca2d95e by keeping both entries. In that merge exports.test.ts moved to codeOf, and action.ts no longer exports wholeCardIds, which that stricter read showed nothing else names. Nothing is left open on the PR. CI on the head ed759596 is red on checks and windows from one test inherited from main: source-files.test.ts flags main's input.test.ts and read-once.test.ts, and main is red the same way at 60f6c9cd. The merge is ready once main's source-files failure is fixed; the PR itself has nothing to fix.

<!-- comment 2026-11-29T02:16:13.966Z -->

Merged origin/main, which now includes #473's source-scan fix, into the branch with no rebase, as 5e292d79. source-files.test.ts, exports, bypasses and the pane action tests pass (16 files, 115 tests), and so does the typecheck. CI is green on 5e292d79. Converged, ready to merge.

<!-- comment 2026-11-29T02:16:33.928Z -->

Pull request #468 merged: Unexport the action symbols nothing else names, and guard against new ones https://github.com/naeemba/dashboard/pull/468
