---
id: 59390d84-c4db-4a39-9e49-755bcdf61171
title: A ship from the board that is queued walks its card home and is dropped
column: Done
order: 860
priority: high
parent: null
branch: a-ship-from-the-board-that-is-queued-walks
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-29T22:01:17.256Z
updatedAt: 2026-12-31T14:08:58.926Z
finishedAt: 2026-12-31T14:08:58.926Z
---

A ship from the board that is queued walks its card home at once, and is then dropped, so it never happens.

`card.move` answers `ran: 'ship'` for a ship that has only been queued (`queued q7, 1st: …`), and `moveOutcome` in `src/renderer/board/after-move.ts` does not tell that from one that started. So `bringHome` puts the card back in the column it came from, and the next drain finds it out of Ship and drops the entry: `cardGone` in `src/main/workers/pane-pool.ts` answers `card … left Ship`. The board says nothing, since `said` is empty for a ship.

It takes nothing unusual: with the worker cap full, move a card from Todo into Ship. The card is back in Todo a moment later and is never shipped, while `docs/ship/README.md` promises that the status bar says `queued q7, 1st` and the card waits in Ship. "Let it finish" on a card moved into Ship ends the same way, since that ship always waits for the run. I checked the pieces together: `moveOutcome` on a queued answer, `returnFromShip`, then `cardGone` on the board that gives.

It was so before this change, which only moved the code here. The fix is for the answer to say whether the ship started or was queued, and for the board to leave a queued one in Ship and say its line.

Issue: https://github.com/naeemba/dashboard/issues/845
Review: https://github.com/naeemba/dashboard/pull/844#discussion_r5091639631

<!-- comment 2026-12-31T14:07:29.119Z -->

Spec check (read only, nothing changed).

1. For the person: the bug is already gone on main, so there is nothing to build there. Is this card closed, or is it now a fix for 2.x? If it goes on as written, the build agent looks for code that no longer exists. Commit b7698c0eb (2026-12-31, in v3.0.0-alpha.4) deleted bringHome, returnFromShip and the 'ship' answer. No column ships a card for its name now (board-decision-39).
   What main does today: a card moved into a column with an instruction stays there, and the board says the answer's first line, such as "queued q7, 1st". See askMove in src/renderer/board/card-moving.ts and moveOutcome in src/renderer/board/after-move.ts. "Let it finish" goes through the same askMove, with no walk home. The 68 tests of after-move, card-moving, move and pane-pool pass. That is from code and tests; I did not try it in the app.

2. The bug is still in origin/2.x (v2.86.1), by reading the code: askMove in src/renderer/board/board-view.ts calls bringHome whenever ran is 'ship', queued or not, and cardGone in pane-pool.ts then drops the entry. With the cap full, a card moved from Todo to Ship goes back to Todo and never ships. The card's fix still fits there, but this branch is cut from main, so a 2.x fix needs a branch off origin/2.x, a pull request against 2.x, and its own file paths: there the code is in board-view.ts, not after-move.ts.

3. The card quotes docs/ship/README.md as promising that the card waits in Ship. On main that scenario is now about `dashboard board ship`, which leaves the card in its column. Only the 2.x README still has the promise.

What has to change: close this card and issue 845 as fixed by b7698c0eb, or rewrite the card for 2.x.

<!-- comment 2026-12-31T14:07:33.236Z -->

Ship failed: Already fixed on main: b7698c0eb (v3.0.0-alpha.4) removed the walk home, so a queued card stays in its column and the board says its queued line. The bug is still in 2.x: close this card and issue 845, or rewrite the card as a fix on a branch off 2.x.
