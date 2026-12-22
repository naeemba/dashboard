---
id: b7e1e5dc-f7dd-447d-a765-3ddfc72d1c93
title: pr create runs gh in the worktree it was called from, not the main checkout
column: Done
order: 16.791044776119403
priority: high
parent: null
branch: pr-create-runs-gh-in-the-worktree-it-was-ca
pullRequest: 581
createdAt: 2026-12-07T13:41:55.231Z
updatedAt: 2026-12-07T14:03:39.968Z
finishedAt: 2026-12-07T14:03:39.968Z
---

Every ledger-cli-ui worker's first `pr create` right after a successful `git push -u` failed: 12 of 12.
`git push -u origin HEAD && node "$DASHBOARD_COMMAND" pr create --base main --title …` answered `Warning: 3 uncommitted changes / aborted: you must first push the current branch to a remote, or use the --head flag`. Each worker found `--head <branch>` on its own, sending the whole body again (2 calls, ~20 s each).

Cause as a reader traced it (verify first): src/main/command/pull-request-program.ts resolves the folder with projectRoot, then gitHubIn(project.project) runs gh there. For a project that does not commit .dashboard/, projectRoot maps a linked worktree to its checkout (board-store.ts ~125). So gh ran in the main checkout, which was on another branch with a gone upstream and three untracked folders. The command's help says "create runs in the folder you are in".

Cost if left: had the main checkout been on a pushed branch, gh would have opened the pull request for that branch, not the worker's.

Wanted: create runs gh in the folder it was called from (or passes --head with that worktree's branch), with a test for a worktree whose checkout holds the board. Check the other pr verbs for the same root.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T13:50:42.175Z -->

Pull request #581 opened: pr create runs gh in the worktree it was called from, not the main checkout https://github.com/naeemba/dashboard/pull/581

<!-- comment 2026-12-07T14:02:23.863Z -->

Review loop on #581: floor-addressed after 1 round, ready to merge. One low finding, fixed in 1d1eb40f (boardTarget answers named, so pull-request-program.ts no longer works it out again with flagOf; test added in board-target.test.ts); the final check accepted that commit, no re-review round ran behind it. Nothing rejected, nothing waiting on a person, no conflict with main. CI passed on the head commit. The round did not change what the card asked for or its design.

<!-- comment 2026-12-07T14:03:39.932Z -->

Pull request #581 merged: pr create runs gh in the worktree it was called from, not the main checkout https://github.com/naeemba/dashboard/pull/581
