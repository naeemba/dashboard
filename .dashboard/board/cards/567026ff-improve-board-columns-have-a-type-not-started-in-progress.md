---
id: 567026ff-68dd-4dec-b0e4-9f8334d7f9d8
title: "[Improve] Board columns have a type (not started, in progress, finished), and the app stops knowing them by name"
column: Backlog
order: 116
priority: high
milestone: v3
parent: null
createdAt: 2026-12-29T10:48:34.731Z
updatedAt: 2026-12-29T10:55:07.065Z
---

- Now: the app knows a column by its name. Only "Done" and "Cancelled" mean finished (`isFinishedColumnName`), and an open pull request moves its card to "Review" by name. On a board with "Shipped" instead of "Done", no card in Shipped is ever finished: a parent card shows it as still under way, the manager counts it as open, and a merged pull request tries to move its card to a "Done" that is not there. A board also cannot leave out Ship, Review, Backlog or Cancelled: they are put back each time it is read.
- Better: every column has a type, saved in the column's data: not started, in progress or finished (as Notion does it). The app asks the type, never the name.
  - Example: a board with Ideas (not started), Building (in progress) and Shipped (finished) works in full. A card in Shipped counts as finished everywhere, and the app adds no columns to the board.
  - Boards that exist today get their types filled in, with no hand edit: Backlog and Todo not started; Done and Cancelled finished; Ship, Doing and Review in progress. What a column with another name gets is not decided.
- To decide in this card:
  - What a pull request opening does to a card once no column is special. Proposed: nothing; only a merge moves the card, into a finished column. This differs from docs/research/v3-plan-details.md (section 1), which has a setting per column, "cards come here when a pull request opens / merges", on for boards that exist today and off for new ones. Pick one and correct the other.
  - Which finished column a merge picks when a board has two. Done and Cancelled are both finished, so the type alone could send a merged card to Cancelled.
  - What a pull request closed without merging does. Today it moves the card from Review or Done back to "Doing", also by name.
  - What replaces the other rules tied to Done or Cancelled alone: the lock on Done cards, `d` moving a card to Cancelled, milestone progress, and the app no longer following a cancelled card's pull request.
- Watch for: columns.json holds a plain list of names today, and the reader drops any entry that is not text. If entries become objects, a 2.x app opening the same board loses the column order and the empty columns.
- If we leave it: a board with its own column names stays half working, and ec2a39a0 (a workflow per board column) cannot be built. That card depends on this one.
- Where: src/shared/board/board.ts (names, `isFinishedColumn`, `isWaitingColumn`, the with...Column repairs), src/main/board/board-store.ts and board-files.ts (columns.json), src/main/board/pull-request-column.ts (moves by pull request), src/shared/board/column-entry.ts (Ship and Review start work by name). More callers match by name: search for `isColumnNamed` and `columnNamed`. Replaces "Finished is decided by name, not position" in board-decision-4, and changes board-decision-6 (docs/board/decisions.md).
- Related: ec2a39a0

<!-- comment 2026-12-29T10:55:07.065Z -->

Decided 2026-12-29: three types only (not started, in progress, finished), saved in the column's data. Where a pull request sends a card is an optional setting on a column: 'cards come here when a pull request opens' and '... when it merges'. With neither set, a pull request moves nothing. A merge does not mean finished: a board can have Ready to release (in progress) that merged cards go to, then Released (finished). Existing boards get today's behaviour filled in. This settles points 1 and 2; what a pull request closed unmerged does, and the Done lock and the d key, are still open.
