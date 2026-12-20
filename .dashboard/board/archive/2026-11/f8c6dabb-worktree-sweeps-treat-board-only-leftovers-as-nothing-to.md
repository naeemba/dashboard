---
id: f8c6dabb-05ce-40e8-b2dc-fed568eb05f7
title: Worktree sweeps treat board-only leftovers as nothing to keep
column: Done
order: 323
priority: medium
parent: null
branch: worktree-sweeps-treat-board-only-leftovers
pullRequest: 393
createdAt: 2026-11-24T13:03:26.403Z
updatedAt: 2026-11-26T12:11:02.963Z
finishedAt: 2026-11-26T12:11:02.963Z
---

2026-11-24: 5 worktrees sat in dashboard.worktrees/ since Nov 16 and no sweep took them. Two held only an uncommitted edit of their own .dashboard/board/cards/<id>.json (PRs #282, #285 merged); two held only an unpushed 'board: ship "…"' commit touching only .dashboard/board/; one was a detached HEAD already on origin/main. worktree.sweep (throwaways) and the leftover sweep (#347) keep anything with uncommitted changes or commits no remote has. Count a change or commit that touches only .dashboard/board/ as nothing to keep (the board lives on the default branch, so the card file in a worktree is a stale copy), in the one predicate both sweeps use, with a test for each of the three cases. Keep refusing a locked worktree or one a pane still uses.

<!-- comment 2026-11-26T10:43:54.420Z -->

From main, 2026-11-26: dirty and pushed count any change or unpushed commit (leftover-sweep.ts:55,58; leftover-worktrees.ts:59); nothing exempts .dashboard/board/. blockingChanges (ship/ship.ts:119) already exempts .dashboard/ for the change check; the unpushed board-only commit case needs a new check. Five such worktrees have sat in dashboard.worktrees/ since Nov 16.

<!-- comment 2026-11-26T11:10:07.519Z -->

Pull request #393 opened: Worktree sweeps treat board-only leftovers as nothing to keep https://github.com/naeemba/dashboard/pull/393

<!-- comment 2026-11-26T11:44:17.076Z -->

Review loop converged, ready to merge. 2 rounds, 6 findings fixed, 0 rejected, nothing open. Round 1 (e563dbbb): removals ask git status with --untracked-files=normal, so the board-only force never takes untracked files a showUntrackedFiles=no config hid; removalChanges reuses workChanges; errors-rule-1 doc names both predicates. Round 2 (f828feae, d3b6eca0): one exported status argument list in ship.ts for all four callers; a test pins the untracked flag. The final check accepted both. No conflicts. CI passed on d3b6eca0. Scope and design unchanged.

<!-- comment 2026-11-26T12:02:44.921Z -->

User's decision applied (f0b6b657): a board-only leftover is swept only once origin's default branch holds the worktree's version of each board file it changed, uncommitted or in an unpushed commit. Held means at the tip or anywhere in origin's history after a fetch, so a Review that origin has since moved to Done still counts. A version origin never held keeps the worktree, and the throwaway reason names the files; a failed fetch keeps it too. New tests: unsynced edit, unsynced board commit, deleted card, fetch failure. ship-decision-7 and the ship/workers README lines are updated. pnpm check passes, and CI passed on f0b6b657. Still open: d on a board-only worktree in the list still removes it without asking. Ready to merge.

<!-- comment 2026-11-26T12:10:35.761Z -->

Merged origin/main (after #396) into the branch as 359f468a. Git merged it cleanly with nothing to resolve. pnpm check passes, CI passed on 359f468a, and GitHub reports the PR mergeable. Ready to merge.

<!-- comment 2026-11-26T12:11:02.941Z -->

Pull request #393 merged: Worktree sweeps treat board-only leftovers as nothing to keep https://github.com/naeemba/dashboard/pull/393
