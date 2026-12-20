---
id: fd7581cf-3d48-4371-b553-4a8c2f26f198
title: Deleting a board-only worktree from the list asks first when its board edits never reached GitHub
column: Done
order: 327
priority: medium
parent: null
branch: deleting-a-board-only-worktree-from-the-lis
pullRequest: 400
createdAt: 2026-11-26T12:06:32.539Z
updatedAt: 2026-11-26T14:04:25.181Z
finishedAt: 2026-11-26T14:04:25.181Z
---

Follow-up to #393 (ship-decision-7). The sweeps now keep a worktree whose board edits are not on origin's default branch (boardNotOnOrigin in src/main/ship/board-on-origin.ts), but pressing d on a board-only worktree in the worktree list still force-removes it without asking. Example: a card edit made in a worktree while offline is gone after one keypress.

Do: when d targets a worktree for which boardNotOnOrigin finds files, ask first (a confirm row the arrow keys walk, per conventions-rule-1) naming the files; a failed fetch counts as not on origin. A worktree whose board edits are all on origin is removed as today. The refusal's predicate is the one the sweeps use (errors-rule-1), with a decision test, and the help blurb and docs updated.

<!-- comment 2026-11-26T13:16:31.287Z -->

Pull request #400 opened: Ask before d removes a worktree whose board edits never reached origin https://github.com/naeemba/dashboard/pull/400

<!-- comment 2026-11-26T13:39:01.009Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed: 6 low/nit findings fixed in 6 commits, all accepted by the final check; checks passed on 5f8da625. One fix narrows the ask: d now asks only about uncommitted board files, since a forced removal keeps the branch and a committed card edit survives on it. Same boardNotOnOrigin predicate, with committedToo=false. Also recorded in ship-decision-7: a worktree with work changes is asked only about those, and the removal waits up to 10 s on a fetch. Nothing open.

<!-- comment 2026-11-26T14:03:13.375Z -->

Sent back for one fix, now done: a worktree with both work changes and uncommitted board edits not on origin now gets a second d question naming both (e.g. 'x has uncommitted changes: src/a.ts, and its board edits of .dashboard/board/cards/a1.json never reached origin/main.'). committedToo=false kept. Tests for the mixed case in worktree-keeper.test.ts and worktree-removal.test.ts; ship-decision-7 no longer lists the edge case. Commits 8c74627e, 97c929c5. pnpm check passes; CI passed on 97c929c5, windows included. Converged, ready to merge.

<!-- comment 2026-11-26T14:04:25.149Z -->

Pull request #400 merged: Ask before d removes a worktree whose board edits never reached origin https://github.com/naeemba/dashboard/pull/400
