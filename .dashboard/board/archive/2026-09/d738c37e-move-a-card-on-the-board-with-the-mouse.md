---
id: d738c37e-e3dc-4b61-998b-bbdb1180cf61
title: Move a card on the board with the mouse
column: Done
order: 41
priority: medium
parent: null
branch: card-drag-with-mouse
pullRequest: 41
updatedAt: 2026-09-15T14:48:15.776Z
finishedAt: 2026-09-15T14:48:15.776Z
---

Drag a card between columns and within a column with the mouse, doing what Shift+Arrow does from the keyboard. The drag moves the selection to that card first, so the highlight and the pointer name the same row.

<!-- comment 2026-09-15T14:48:15.776Z -->

Shipped in PR #41. Native HTML5 drag and drop: a card is draggable, a column takes the drop, and dropCard in board.ts lands it on a column and a row. The row rule lives in board-drag.ts with its test — a card is claimed from its middle down, so the bottom half of the last card means the end of the column. A drop into Ship ships, so landsInShip now takes 'drop' beside the four directions. A click moves the selection onto a card and opens its title. Cost: text inside a card can no longer be selected with the mouse, because the card is draggable.
