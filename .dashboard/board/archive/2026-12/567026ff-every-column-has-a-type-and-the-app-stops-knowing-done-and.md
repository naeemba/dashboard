---
id: 567026ff-68dd-4dec-b0e4-9f8334d7f9d8
title: Every column has a type, and the app stops knowing Done and Cancelled by name
column: Done
order: 823
priority: high
milestone: v3/column workflows
parent: null
branch: every-column-has-a-type-and-the-app-stops-k
pullRequest: 837
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T10:48:34.731Z
updatedAt: 2026-12-29T13:17:46.512Z
finishedAt: 2026-12-29T13:17:46.512Z
---

Each column's type is saved with the board, and everything that asks for Done or Cancelled by name asks the type instead. Boards of today get their types from their names, with no hand edit.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 1. Every column has a type: not started, in progress, finished or cancelled. It is saved with the column. The app asks the type and never the name.
- 3. Example: on a board with Ideas, Building and Shipped, a card in Shipped (finished) counts as finished everywhere: its parent's progress, the manager, and milestones. A cancelled card counts in no total, as today.
- 21. The delete key moves a card to the cancelled column. A card already there, a card in a finished column, or any card on a board with no cancelled column is deleted after a confirm, as today.
- 22. A card in a finished column moves only by dragging, as in Done today.
- 25. The same can be written in the board's file, which has a schema. A mistake in one column is shown with the file and the field, and that column starts nothing until it is mended. A file that can't be read at all is shown too, starts nothing, and is never written over.
- 31. An older version of the app that opens the board shows every column, in order, and does not lose the settings when it saves. The empty columns it adds back are not shown in the new version.
- 29, the part on types: Backlog and Todo are not started, Done is finished, Cancelled is cancelled, and any other column is in progress. Boards of today get this and no rule.
- Of 25, the schema and the errors cover the fields there are so far.
- Ship, Review and pull requests go on as today on boards with those names.

## Not included

- Boards without Ship, Review, Backlog or Cancelled: the next card. A form for the type: a later one.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

Correct the workflow part of docs/research/v3-plan.md and v3-plan-details.md in this pull request, as the spec says.

<!-- comment 2026-12-29T10:55:07.065Z -->

Decided 2026-12-29: three types only (not started, in progress, finished), saved in the column's data. Where a pull request sends a card is an optional setting on a column: 'cards come here when a pull request opens' and '... when it merges'. With neither set, a pull request moves nothing. A merge does not mean finished: a board can have Ready to release (in progress) that merged cards go to, then Released (finished). Existing boards get today's behaviour filled in. This settles points 1 and 2; what a pull request closed unmerged does, and the Done lock and the d key, are still open.

<!-- comment 2026-12-29T11:54:42.053Z -->

Changed on 2026-12-29 with the approved spec: there are four types, not three; cancelled is a type of its own. The description above is the current one, and the pull request settings are in card ddcc1b3d.

<!-- comment 2026-12-29T12:30:45.365Z -->

Pull request #837 opened: feat(board): give every column a type and stop asking for Done by name https://github.com/naeemba/dashboard/pull/837

<!-- comment 2026-12-29T13:16:32.235Z -->

Review loop on #837 converged, ready to merge: 3 rounds, 16 findings fixed, 0 rejected, nothing open, CI passed on the head commit. For the next card (boards without Ship, Review, Backlog or Cancelled): since af76b8728 the app leaves out only an empty Cancelled that an older app added back. An empty Backlog, Ship or Review is always shown in this version, so that card has to hide those three when an older app adds them back (spec 31), in columnNames in src/main/board/board-store.ts.

<!-- comment 2026-12-29T13:17:46.420Z -->

Pull request #837 merged: feat(board): give every column a type and stop asking for Done by name https://github.com/naeemba/dashboard/pull/837
