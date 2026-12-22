---
id: 82f4481b-977b-405c-a0a4-2a7e28aa930f
title: pane run --worktree and ship work on a project whose remote is not origin
column: Done
order: 16.51741293532338
priority: high
parent: null
branch: pane-run-worktree-and-ship-work-on-a-projec
pullRequest: 353
createdAt: 2026-11-24T10:58:05.980Z
updatedAt: 2026-11-24T11:53:37.911Z
finishedAt: 2026-11-24T11:53:37.911Z
---

Retro 2026-11-24. src/main/app/git.ts:67-90 (baseBranch, baseBranchNow) hardcode 'origin' and defaultBranch tries only main/master. insta-experiences has remote 'gitlab' and branch 'develop': 'pane run 1:1 --worktree' answered 'cannot work out which branch on origin is the main one', so its main made 138 worktrees by hand with symlinked node_modules (one hid a broken lockfile merge). Work out the remote (the current branch's upstream, else the only remote, else origin), accept <remote>/HEAD, and let 'project set' name a base branch for a project where neither guess holds. Every other 'origin' assumption on the same path (board on the default branch, pr land, worktree sweep's 'commits no remote has') gets the same remote.

<!-- comment 2026-11-24T11:21:22.936Z -->

Pull request #353 opened: Ship and pane run --worktree on a project whose remote is not origin https://github.com/naeemba/dashboard/pull/353

<!-- comment 2026-11-24T11:44:27.922Z -->

PR #353 review loop: converged, ready to merge. 2 rounds (floor-addressed). Round 1 fixed 4 findings in 170525e6 (the project's remote is now chosen from what a branch switch leaves alone) and rejected 1 (GitLab review path in work-card-skill.ts, later work that predates this PR). Round 2 fixed the low-tagged remote-rule wording in the agent texts in b0e42033, and the final check accepted it. No conflict with main, nothing waiting on a person. CI on b0e42033: 5/5 passed.

<!-- comment 2026-11-24T11:53:37.882Z -->

Pull request #353 merged: Ship and pane run --worktree on a project whose remote is not origin https://github.com/naeemba/dashboard/pull/353
