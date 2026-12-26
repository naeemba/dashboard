---
id: bdc78d58-4841-429f-bda0-06de33534835
title: "Card window redone on the base parts: spacing, hover and edit states, styled menus"
column: Done
order: 798
priority: high
milestone: v3
parent: null
branch: card-window-redone-on-the-base-parts-spacin
pullRequest: 803
assignee: Naeem Baghi
agent: terminal 10
createdAt: 2026-12-23T19:19:41.009Z
updatedAt: 2026-12-26T00:02:43.630Z
finishedAt: 2026-12-26T00:02:28.314Z
---

Builds on the card "Base UI parts: spacing tokens, field row, select, editable text, chip, button". Rebuild the card window (`board-detail.ts`, `card-detail.css`, `card-fields.ts`, `card-pick-popup.ts`) and the board's popups on those parts, following the mockup the owner approved there.

- Real spacing between the header, the field block, the notes, the subtasks and the trail.
- Field rows show on hover and focus that they can be clicked, and look different while being edited.
- The Column, Priority, Milestone and Worked-by lists are styled menus with padding, a highlighted row and a raised surface, not bare text over the page.
- Colour hierarchy: labels quiet, values readable, chips (priority, column) coloured by meaning.
- Every behaviour from board-decision-17 stays: click and Enter edit, the arrows walk the rows, Esc cancels.

Screenshots come from `scripts/performance/screenshot.mjs`, with before and after in the PR.

<!-- comment 2026-12-25T23:29:36.514Z -->

Pull request #803 opened: Card window in the v3 look: two columns, room between the parts, styled menus https://github.com/naeemba/dashboard/pull/803

<!-- comment 2026-12-25T23:30:19.648Z -->

Pull request #803 opened: Card window in the v3 look: two columns, room between the parts, styled menus https://github.com/naeemba/dashboard/pull/803

<!-- comment 2026-12-26T00:01:21.387Z -->

Review loop on #803 converged, ready to merge: 2 rounds, 11 findings fixed, 0 rejected, nothing open, CI passed on the head commit. One fix reaches the old look too: the title's edit box now wraps and grows with a long title in both looks.

<!-- comment 2026-12-26T00:02:28.171Z -->

Pull request #803 merged: Card window in the v3 look: two columns, room between the parts, styled menus https://github.com/naeemba/dashboard/pull/803

<!-- comment 2026-12-26T00:02:43.553Z -->

Pull request #803 merged: Card window in the v3 look: two columns, room between the parts, styled menus https://github.com/naeemba/dashboard/pull/803
