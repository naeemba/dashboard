---
id: 855f4211-5d27-40b8-ac01-bd90389a03b8
title: Parallel worktree workers on a project without pull requests race on main
column: Done
order: 469
priority: medium
parent: null
branch: parallel-worktree-workers-on-a-project-with
pullRequest: 554
createdAt: 2026-12-05T21:49:38.029Z
updatedAt: 2026-12-06T11:25:36.432Z
finishedAt: 2026-12-06T11:25:36.432Z
---

Retro 2026-12-06, tech-news-channel: 3 of 3 workers started with --worktree pushed straight to main; one merged another's half-done commit, one push was rejected non-fast-forward, and main's deploy shipped 6:2's avatar commit when it meant 6:1's dedupe fix. Change: pane start --worktree, when another live worker in the same project holds a worktree, says so in its answer and in the worker's prompt (others at work: <panes, tasks>; pull before you push; tell main the commit you pushed). Consider a project setting for branch-and-report so main merges. Keep it small.

<!-- comment 2026-12-05T23:35:20.487Z -->

Pull request #554 opened: Tell a --worktree worker who else is at work in the project's worktrees https://github.com/naeemba/dashboard/pull/554

<!-- comment 2026-12-05T23:46:58.052Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 2 findings in ce0e4b0e: every --worktree worker, even with nobody beside it, is now asked to pull before it pushes and name its commit; a finished neighbour is named as done. Re-review found nothing open. CI green on the head commit.

<!-- comment 2026-12-06T11:25:36.390Z -->

Pull request #554 merged: Tell a --worktree worker who else is at work in the project's worktrees https://github.com/naeemba/dashboard/pull/554
