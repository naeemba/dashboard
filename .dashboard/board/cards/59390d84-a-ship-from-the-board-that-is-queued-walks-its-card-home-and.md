---
id: 59390d84-c4db-4a39-9e49-755bcdf61171
title: A ship from the board that is queued walks its card home and is dropped
column: Ship
order: 1
priority: high
parent: null
branch: a-ship-from-the-board-that-is-queued-walks
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-29T22:01:17.256Z
updatedAt: 2026-12-31T14:06:14.585Z
---

A ship from the board that is queued walks its card home at once, and is then dropped, so it never happens.

`card.move` answers `ran: 'ship'` for a ship that has only been queued (`queued q7, 1st: …`), and `moveOutcome` in `src/renderer/board/after-move.ts` does not tell that from one that started. So `bringHome` puts the card back in the column it came from, and the next drain finds it out of Ship and drops the entry: `cardGone` in `src/main/workers/pane-pool.ts` answers `card … left Ship`. The board says nothing, since `said` is empty for a ship.

It takes nothing unusual: with the worker cap full, move a card from Todo into Ship. The card is back in Todo a moment later and is never shipped, while `docs/ship/README.md` promises that the status bar says `queued q7, 1st` and the card waits in Ship. "Let it finish" on a card moved into Ship ends the same way, since that ship always waits for the run. I checked the pieces together: `moveOutcome` on a queued answer, `returnFromShip`, then `cardGone` on the board that gives.

It was so before this change, which only moved the code here. The fix is for the answer to say whether the ship started or was queued, and for the board to leave a queued one in Ship and say its line.

Issue: https://github.com/naeemba/dashboard/issues/845
Review: https://github.com/naeemba/dashboard/pull/844#discussion_r5091639631
