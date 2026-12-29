---
id: faf6ad7f-dd9e-4d25-a14d-49bbb4393903
title: A board can have any columns, with any names
column: Done
order: 824
priority: high
milestone: v3/column workflows
parent: null
branch: a-board-can-have-any-columns-with-any-names
pullRequest: 838
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-29T11:52:03.921Z
updatedAt: 2026-12-29T14:31:49.343Z
finishedAt: 2026-12-29T14:31:49.343Z
---

The app stops putting Ship, Review, Backlog and Cancelled back on a board that leaves them out, and what still goes by the names Todo and Review goes by type or setting.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 2. A board can have any columns, with any names. The app adds none to a board that leaves some out.
- 6. What goes by the names Todo and Review today goes by settings: a card is in review when it is in the column open pull requests go to, a milestone's next card is the first in the last not started column, and the manager counts cards by type.
- 26. A card whose column the board doesn't know is still shown, in a column of that name that is in progress and starts nothing.
- Tried on a board with Ideas, Building and Shipped: cards are added, moved, counted and shown right everywhere.
- Of 6, the setting for open pull requests comes with a later card. Until then the column for them is the one named Review, if there is one.
- Ship, Review and pull requests go on as today on boards with those names.

## Not included

- Pull request settings, instructions, and a form.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

567026ff-68dd-4dec-b0e4-9f8334d7f9d8 (Every column has a type, and the app stops knowing Done and Cancelled by name)

<!-- comment 2026-12-29T12:30:35.239Z -->

Found while building 567026ff (#837): on a board git tracks, a column removed by hand comes back at the next sync, and an older app's sync can undo a hand edit that isn't committed yet. A column taken out must stay out for this card to be done.

<!-- comment 2026-12-29T13:17:07.363Z -->

From the review of #837: an older app adds Ship, Review, Backlog and Cancelled back, empty, whenever it saves. #837 leaves out only an added-back Cancelled. This card must leave out the other three as well, or a person who removes Ship sees an empty Ship return after a teammate on the older app saves (31).

<!-- comment 2026-12-29T13:49:47.006Z -->

Pull request #838 opened: A board can have any columns, with any names https://github.com/naeemba/dashboard/pull/838

<!-- comment 2026-12-29T14:30:15.737Z -->

Review loop on #838 converged, ready to merge: 3 rounds, 14 findings fixed, none rejected or open, CI passed on 83d0e4ebb. One design detail changed in review: the empty Ship, Review, Backlog and Cancelled an older app adds back are left out only when every other column has an entry in column-settings.json (was: more than half).

<!-- comment 2026-12-29T14:31:49.192Z -->

Pull request #838 merged: A board can have any columns, with any names https://github.com/naeemba/dashboard/pull/838
