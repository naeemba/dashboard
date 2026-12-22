---
id: ecd1f142-8c6b-4d0b-9097-819fa30cde86
title: Board card writes never leave the main checkout dirty
column: Done
order: 16.557213930348258
priority: high
parent: null
branch: board-card-writes-never-leave-the-main-chec
pullRequest: 379
createdAt: 2026-11-26T08:24:29.163Z
updatedAt: 2026-11-26T08:40:17.746Z
finishedAt: 2026-11-26T08:40:17.746Z
---

Retro 2026-11-26: in kamandsystem's main session, git pull failed 4 times with 'Your local changes to .dashboard/board/cards/*.json would be overwritten', and main sidestepped it with a throwaway worktree ('the board files the app keeps writing here'). The board command commits and pushes its own writes, so find which writer leaves uncommitted card files in the project checkout (the app's own UI writes, an offline fallback, a write raced against a pull, or a worktree board?) and make it commit them or never leave them there. Evidence: /tmp/retro2/00-ce-personal-kamandsystem.txt lines 498, 522, 547, 672, 697.

<!-- comment 2026-11-26T08:34:23.821Z -->

Pull request #379 opened: Fast-forward the checkout past untracked files after a board sync https://github.com/naeemba/dashboard/pull/379

<!-- comment 2026-11-26T08:39:20.645Z -->

Review loop on #379: converged, ready to merge. 1 round, review found nothing, no fix commits, no conflict with main. CI passed on 0d4eac01. Scope matches the card: checkoutStep now ignores untracked files, so a checkout with an untracked .claude/ fast-forwards after a board write instead of keeping the card edit uncommitted. Still dirty by design: a checkout on another branch, one ahead of origin, or one with a tracked change outside .dashboard/.

<!-- comment 2026-11-26T08:40:17.709Z -->

Pull request #379 merged: Fast-forward the checkout past untracked files after a board sync https://github.com/naeemba/dashboard/pull/379
