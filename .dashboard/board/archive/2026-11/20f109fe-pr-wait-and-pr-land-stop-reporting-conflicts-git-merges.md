---
id: 20f109fe-925b-4847-8cd5-0e1df4880314
title: pr wait and pr land stop reporting conflicts git merges cleanly
column: Done
order: 16.621890547263682
priority: high
parent: null
branch: pr-wait-and-pr-land-stop-reporting-conflict
pullRequest: 428
createdAt: 2026-11-27T21:54:03.861Z
updatedAt: 2026-11-28T03:20:50.705Z
finishedAt: 2026-11-28T03:20:50.705Z
---

In 5 recent sessions (retro 2026-11-28) pr wait answered 'conflicts with main: git could not name the files (<tree id>)' although git merge-tree exited 0: a clean merge. The cause: .gitattributes merges docs/**/history.md with merge=union, which local git honours and GitHub's mergeability does not, so GitHub says CONFLICTING. Each one cost a merge, a full check, a push and a CI run, twice a /pr-conflicts turn. conflictLine / conflictedFiles in src/main/command/pull-request-cli.ts (~line 253) print 'could not name the files' on a clean merge-tree. Wanted: when merge-tree merges clean, say so plainly and resolve it without an agent turn (merge the base into the branch and push from a temporary worktree, then wait on the new head), falling back to /pr-conflicts only on a real conflict. Update pull-request-cli.test.ts (~line 321), which locks in the old wording, and the pr docs.

<!-- comment 2026-11-27T23:41:45.071Z -->

Pull request #428 opened: pr wait and pr land merge and push a conflict git merges cleanly https://github.com/naeemba/dashboard/pull/428

<!-- comment 2026-11-28T03:20:37.715Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed, floor low). Round 1 fixed 3 threads (1 commit); round 2 fixed the last low thread: the 'pull <branch> before pushing again' hint was dropped when a conflict verdict followed a pushed clean merge, now its own field plus a test (2 commits). Commits 93f831f5, 411f1cb9, 4904cf6d; final check accepted both. No conflicts with main, nothing blocked on a person, CI green on the head commit. Step 1 printed: was ready.

<!-- comment 2026-11-28T03:20:50.680Z -->

Pull request #428 merged: pr wait and pr land merge and push a conflict git merges cleanly https://github.com/naeemba/dashboard/pull/428
