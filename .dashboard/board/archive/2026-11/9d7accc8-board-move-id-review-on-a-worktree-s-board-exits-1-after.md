---
id: 9d7accc8-2c04-40f5-a5a9-c315b9ff7e45
title: board move <id> Review on a worktree's board exits 1 after moving
column: Done
order: 200
priority: medium
parent: null
branch: work-board-card-9d7accc8-2c04-40f5-a5a9-c31
pullRequest: 249
createdAt: 2026-11-07T13:28:49.805Z
updatedAt: 2026-11-09T20:55:03.145Z
finishedAt: 2026-11-09T20:55:03.145Z
---

From the screen-worker trial (#227). On a worktree's board a move is only a move, yet board move <id> Review writes the column and then exits 1 with "has no worktree to review; ship it first", because the branch's copy of the card has no worktree field. Every worker's move to Review prints a failure that did not fail. Fix: on a worktree's board, a move into Review or Ship does not ask the app to start anything, and exits 0.

<!-- comment 2026-11-07T13:54:58.634Z -->

Hit all three workers of the 2026-11-07 batch (#227, #228, #229); each one's move && set && commit chain broke on the exit 1.

<!-- comment 2026-11-08T22:04:58.647Z -->

Shipped in #249: on a worktree's board a move (Review, Ship included) is a file edit and exits 0; the command and the app's isProjectBoard both read the folder's .git (linked-worktree.ts). --notes was not this bug: move refuses extra words; set --notes replaces the description by design, comment appends.

<!-- comment 2026-11-09T20:55:03.145Z -->

Pull request #249 merged: board: a move on a worktree's board is only a move, and exits 0 https://github.com/naeemba/dashboard/pull/249
