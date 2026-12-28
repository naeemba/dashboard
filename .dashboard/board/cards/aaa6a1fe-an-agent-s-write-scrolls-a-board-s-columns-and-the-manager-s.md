---
id: aaa6a1fe-3c92-418d-ab2d-6f54155c39ff
title: An agent's write scrolls a board's columns and the manager's boards away from where you were
column: Backlog
order: 112
priority: medium
parent: null
createdAt: 2026-12-28T20:33:56.172Z
updatedAt: 2026-12-28T20:33:56.172Z
---

A write by an agent still moves the other two scrolls of a board: the one up and down in each column, and the manager's list of boards.

`showSelection` in `src/renderer/board/bring-into-view.ts` puts back only `.board-columns`. Two more scrollers move on the same redraw, as they did before #829:

1. **Each column's own scroll.** `render()` builds every `.board-column` again, so each one starts at the top, and only the selected card's column is scrolled back to its card. Scroll down a long Review column to read, with the selection in Backlog: an agent moves any card, and Review is back at its top.
2. **The manager's list of boards.** `card.scrollIntoView` there also scrolls `.cards`, which holds every project's board. Read the first project's board there while an agent in the last project writes a card: the list jumps to the last project's selected card. A worktree change redraws every board in turn and lands on the last one that has a selected card.

For a redraw nobody here asked for, keep each column's `scrollTop` beside the `scrollLeft` that `render()` keeps already, and put `.cards` back the way the columns are put back in `showSelection`.

Found in the review of #829: https://github.com/naeemba/dashboard/pull/829#discussion_r5078560651

Issue: https://github.com/naeemba/dashboard/issues/830
Review: https://github.com/naeemba/dashboard/pull/829#discussion_r5078560651
