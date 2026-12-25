---
id: bdc78d58-4841-429f-bda0-06de33534835
title: "Card window redone on the base parts: spacing, hover and edit states, styled menus"
column: Doing
order: 3
priority: high
milestone: v3
parent: null
branch: card-window-redone-on-the-base-parts-spacin
assignee: Naeem Baghi
agent: terminal 10
createdAt: 2026-12-23T19:19:41.009Z
updatedAt: 2026-12-25T22:55:15.693Z
---

Builds on the card "Base UI parts: spacing tokens, field row, select, editable text, chip, button". Rebuild the card window (`board-detail.ts`, `card-detail.css`, `card-fields.ts`, `card-pick-popup.ts`) and the board's popups on those parts, following the mockup the owner approved there.

- Real spacing between the header, the field block, the notes, the subtasks and the trail.
- Field rows show on hover and focus that they can be clicked, and look different while being edited.
- The Column, Priority, Milestone and Worked-by lists are styled menus with padding, a highlighted row and a raised surface, not bare text over the page.
- Colour hierarchy: labels quiet, values readable, chips (priority, column) coloured by meaning.
- Every behaviour from board-decision-17 stays: click and Enter edit, the arrows walk the rows, Esc cancels.

Screenshots come from `scripts/performance/screenshot.mjs`, with before and after in the PR.
