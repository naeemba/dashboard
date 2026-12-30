---
id: 18b1992b-a6e7-4e62-b1b1-c42c7ecf370f
title: The board's toolbar buttons do nothing on the first click while a card's box is open
column: Backlog
order: 131
priority: low
parent: null
createdAt: 2026-12-30T02:43:25.926Z
updatedAt: 2026-12-30T02:43:25.927Z
---

Open a card's title box, then click Search, Sort, Filter or the filter's reset. The box closes and nothing opens, so you have to click again. The press closes the box, which draws the board anew, and the pressed button is off the page before the mouse button comes up. onRelease in src/renderer/board/board-view.ts already mends this for the cards and the column gears; src/renderer/board/board-toolbar.ts could use it, or keep its buttons between draws as it does with Display.

Issue: https://github.com/naeemba/dashboard/issues/855
Review: https://github.com/naeemba/dashboard/pull/854#discussion_r5093579634
