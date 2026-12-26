---
id: 43677733-bf2f-4829-908a-c9796781fa1e
title: "Board: the milestone switcher and the hidden-card lines name the shipped key, not the set one"
column: Backlog
order: 90
priority: low
parent: null
createdAt: 2026-12-26T00:26:15.991Z
updatedAt: 2026-12-26T00:26:15.991Z
---

**The milestone switcher and the hidden-card lines name the shipped key, not the one in the settings**

- `src/renderer/board/milestone-row.ts:70`: "Milestone: M shows the next, Shift+M picks"
- `src/renderer/board/board-filter.ts:299`: "The filter hides every card in this column — Shift+F shows them again"
- `src/renderer/board/board-filter.ts:303`: "M or Shift+M shows another milestone"
- `src/renderer/board/board-filter.ts:307`: "/ or a filter reaches older cards"

What happens: rebind "Clear the filter" from Shift+F to another key, then press a card key in a column the filter has emptied. The status line says Shift+F shows the cards again, and Shift+F does nothing.

`BoardOptions.binding` is there since #807: pass it to `createMilestoneRow` and to the `refusal` words in `HIDDEN_WORDS`.

Review: https://github.com/naeemba/dashboard/pull/807
Issue: https://github.com/naeemba/dashboard/issues/808
