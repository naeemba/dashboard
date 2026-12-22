---
id: 4b74d41a-276f-4d6a-ad42-cc690e7e627e
title: board in a worktree of a project whose board is not committed reads the checkout's board
column: Done
order: 16.736318407960198
priority: high
parent: null
branch: board-in-a-worktree-of-a-project-whose-boar
pullRequest: 516
createdAt: 2026-12-02T11:21:45.968Z
updatedAt: 2026-12-02T11:48:16.672Z
finishedAt: 2026-12-02T11:48:16.672Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #5 bug: all 3 ledger-cli-ui worktree sessions got 'no card with id' from board show: that repository does not commit .dashboard/, so projectRoot stops at the worktree and reads an empty board; each spent 2-3 calls finding --project, one commented from the main checkout. Want: a worktree with no .dashboard resolves to its checkout's (git common dir) board. src/main/board/board-target.ts.

<!-- comment 2026-12-02T11:28:53.342Z -->

Pull request #516 opened: board: a worktree with no .dashboard works on its checkout's board https://github.com/naeemba/dashboard/pull/516

<!-- comment 2026-12-02T11:46:40.068Z -->

Review loop: converged, ready to merge. 3 rounds, 4 findings addressed, 0 rejected, nothing open. Fixes: f523ba64 (worktree whose checkout is not where it records stays on its own board), 3db2e66d (a move from a worktree onto its checkout's board stays a fix), 1ac67c67 (checkout path with trailing slash or symlink still matched). CI green on the head commit; no conflicts with main.

<!-- comment 2026-12-02T11:48:16.622Z -->

Pull request #516 merged: board: a worktree with no .dashboard works on its checkout's board https://github.com/naeemba/dashboard/pull/516
