---
id: 7c3bd72f-85ac-4faa-8d52-9c0b44f110a2
title: Split board-view.ts along its drag-and-drop seam
column: Done
order: 318
priority: low
parent: null
branch: split-board-view-ts-along-its-drag-and-drop
pullRequest: 392
updatedAt: 2026-11-26T11:12:07.767Z
finishedAt: 2026-11-26T11:12:07.767Z
---

board-view.ts sits at 597 of 600 code lines. Move beginDrag, endDrag, dropOnColumn (and clickCard if it fits) beside drop-marker.ts so the next board change does not have to split it first. Raised on PR #171.

<!-- comment 2026-11-26T10:43:34.193Z -->

From main, 2026-11-26: board-view.ts is at 599 code lines against the 600 max-lines limit; the drag-and-drop functions are around :506-569.

<!-- comment 2026-11-26T10:57:40.662Z -->

Pull request #392 opened: Move the board's drag and drop out of board-view.ts https://github.com/naeemba/dashboard/pull/392

<!-- comment 2026-11-26T11:11:29.664Z -->

Review loop on #392: converged, ready to merge. 1 round, floor-addressed: a low (endDrag comment named change(); now names ports.move) and a nit (createCardDragging param host -> ports), both fixed, final check accepted both. No conflicts. CI passed on c4b3c633. No change to scope or design.

<!-- comment 2026-11-26T11:12:07.708Z -->

Pull request #392 merged: Move the board's drag and drop out of board-view.ts https://github.com/naeemba/dashboard/pull/392
