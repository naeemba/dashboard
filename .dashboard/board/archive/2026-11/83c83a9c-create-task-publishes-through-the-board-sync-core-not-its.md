---
id: 83c83a9c-c06a-428b-b5ff-b1ddc60cde82
title: create-task publishes through the board sync core, not its own worktree loop
column: Done
order: 16.64179104477612
priority: high
parent: null
branch: create-task-publishes-through-the-board-syn
pullRequest: 449
createdAt: 2026-11-28T21:35:17.763Z
updatedAt: 2026-11-29T00:21:37.674Z
finishedAt: 2026-11-29T00:21:37.674Z
---

Whole-app review 2026-11-29.
This merges two findings that report the same duplication.
Problem: two programs put a board edit onto <remote>/<default branch>, and each writes the whole loop. syncBoard (board-sync-git.ts:57-116): fetch with retryAfter and FETCH_TIMEOUT (75), the `merge-base --is-ancestor` landed check (84), boardAt into a scratch index, edit, commitBoard, push with NO_HOOKS and PUSH_TIMEOUT (97-107), then retryAfter, lostRace or droppedPushReason. create-task repeats it in run() (create-task-program.ts:125-161) and fileOnce (69-118). The copies have drifted: (a) create-task runs `git worktree add --detach` into tmpdir (72). board-decision-5 (docs/board/decisions.md:169-233, esp. 193-197) rejected that because a program killed half way leaves a worktree record behind. (b) Its fetch and push go through a private execFileSync wrapper (32-52, a near-copy of gitNow/gitNowOrNull in app/git.ts:40-52 that wraps stderr in ExpectedFailure) with no timeout; app/git.ts:37 says the blocking form is never for the network. The blocking call itself is justified at :30 for a short-lived program; the gap is the missing timeout. (d) The broken-file refusal and its path cleanup are written twice (create-task-program.ts:81, board-sync-git.ts:195). Not a drift: create-task printing git's own sentence for other push failures is documented and tested; keep it.
What happens: offline, `/create-task` called from claude-pr-loop sits on `git fetch` until ssh gives up, which can take minutes, while `board add` gives up in 10 seconds. If it is killed mid-run (Ctrl-C or the agent's tool timeout), a `create-task-*` worktree stays registered until `git worktree prune`. The next fix to retries or the landed check in syncBoard misses create-task.
Root fix: take an async publish core out of syncBoard, taking remote and branch: fetch with retry and FETCH_TIMEOUT, the landed check, boardAt on the tip, the edit, commitBoard, push with PUSH_TIMEOUT and retry. syncBoard keeps checkoutPending/rebaseBoardChange, updateCheckout and its ls-files early return on top. The core needs: a seed path (boardAt today refuses a tip with no board; --seed writes one), a dry run that reports what would be staged instead of pushing, and caller-worded refusals. create-task must not call syncBoard as it stands: that would push your local unsaved board edits with the new card and move your checkout. runCreateTask becomes async and calls the core.
Deleted: create-task's git/gitOrNull wrapper, its worktree add/remove/prune, fileOnce, run()'s retry loop, and the second broken-file refusal.
Guard: change the worktree count for create-task-program.ts in bypasses.test.ts to 0. Keep the existing create-task scenarios passing (including the remote hook refusal printing git's sentence) and add one that a fetch past FETCH_TIMEOUT gives up. Rewrite the /create-task section of docs/board/README.md (378-383) in the same PR, since it says a worktree is used. If this is too big for one PR, land the core extraction with syncBoard as its only caller first, then move create-task onto it.
Files: src/main/board/create-task-program.ts, src/main/board/board-sync-git.ts, src/main/app/git.ts, src/main/actions/bypasses.test.ts, docs/board/README.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T22:56:30.105Z -->

Pull request #449 opened: create-task publishes through the board's sync core, not its own worktree loop https://github.com/naeemba/dashboard/pull/449

<!-- comment 2026-11-29T00:20:32.163Z -->

Review loop converged after 3 rounds. It addressed 3 findings and rejected none, in commits a4743f20 and 390ac243, plus e1a7f7bc, which merged main in after GitHub reported a conflict. git merged docs/board/history.md on its own. After that merge, pnpm check passed and CI passed on the head commit. Nothing is left open. Converged, ready to merge.

<!-- comment 2026-11-29T00:21:37.630Z -->

Pull request #449 merged: create-task publishes through the board's sync core, not its own worktree loop https://github.com/naeemba/dashboard/pull/449
