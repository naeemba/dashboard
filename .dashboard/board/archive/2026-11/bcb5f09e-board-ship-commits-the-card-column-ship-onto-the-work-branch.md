---
id: bcb5f09e-3258-4fb1-8819-d8fbfa6fd0c4
title: board ship commits the card, column Ship, onto the work branch
column: Done
order: 16.437810945273633
priority: high
parent: null
branch: board-ship-commits-the-card-column-ship-ont
pullRequest: 321
createdAt: 2026-11-17T12:28:13.923Z
updatedAt: 2026-11-17T13:13:29.583Z
finishedAt: 2026-11-17T13:13:29.583Z
---

Every shipped card's branch starts with a 'board: ship' commit (e.g. c6d62239 on pane-send-refuses-text-that-starts-claude) that sets the card's column to Ship in .dashboard/board/cards/<id>.json. The PR carries that file; when it merges, main's card is written back to Ship, which can start an agent on a card already done (#310 hit this). Seen on #317 and #318 the same day. The ship should write the card on origin's default branch only, never into the worktree's branch, and a test should hold it. Found 2026-11-17.

<!-- comment 2026-11-17T12:58:11.997Z -->

PR #321: the ship no longer commits the card onto its branch; tests hold it. Left out, older and separate: board-program.ts writeHere fallback writes a worktree's card file in place when the sync to origin fails (offline, or losing the push race three times), and that copy can then be committed on the branch and ride its merge. Worth its own card.

<!-- comment 2026-11-17T12:58:27.130Z -->

Pull request #321 opened: A ship commits no board move onto the card's branch https://github.com/naeemba/dashboard/pull/321

<!-- comment 2026-11-17T13:12:20.905Z -->

PR #321 review loop: converged, ready to merge. 1 round, status floor-addressed: the review posted 4 low/nit findings (resumed-ship comment wording, a named branch-untouched test, a citation in docs/board/README.md, a trailing blank line). All 4 were fixed in 3341a616, which no re-review checked. No conflict with main. CI: 5/5 checks pass on the head commit.

<!-- comment 2026-11-17T13:13:29.557Z -->

Pull request #321 merged: A ship commits no board move onto the card's branch https://github.com/naeemba/dashboard/pull/321
