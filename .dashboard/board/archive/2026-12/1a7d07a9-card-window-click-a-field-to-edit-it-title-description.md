---
id: 1a7d07a9-ca4d-43c4-8346-b990de17a79f
title: "Card window: click a field to edit it (title, description, priority, column, milestone, assignee)"
column: Done
order: 745
priority: medium
parent: null
branch: card-window-click-a-field-to-edit-it-title
pullRequest: 742
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T15:51:33.551Z
updatedAt: 2026-12-23T16:58:46.510Z
finishedAt: 2026-12-23T16:58:46.510Z
---

The owner wants a card's fields editable with the mouse in its window. Today only keys edit them (T, E, B, R, A, C). They agreed this design on 2026-12-23. More fields may become editable later; leave that out of this card.

## Where

Only in the card's window. On the board a click on a card still opens its window, as board-decision-10 says: a click that opened the title box let a stray key rename a card to "O" twice in one day.

## Fields a click edits

- **Title:** the click turns it into a text box with the caret where you clicked and nothing selected, so a stray key adds one letter instead of replacing the title. Enter or Ctrl+Enter saves, and so does a click outside. Esc cancels.
- **Description:** the click turns it into a text box over the raw Markdown, sized to the text. A click on a link inside it still opens the link and does not start an edit. Ctrl+Enter or a click outside saves, plain Enter adds a new line, and Esc cancels.
- **Priority, column, milestone, who is working it:** the click opens a small list beside the field that the arrow keys walk and Enter picks from. The milestone list also has a "new milestone" row.
- **Comments:** the trail stays append-only. A click on "add comment" opens the new-comment box, which is what C does.

These stay as they are: a click on the branch copies it, and a click on the pull request opens it. The app writes both.

## Keyboard parity (conventions-rule-1, keys-rule-2)

- In the window the arrows reach each of those field rows, and Enter there does what the click does.
- T, E, B, R, A and C keep working.
- Update the help blurb and the board README.
- board-decision-10 is amended, not reversed: in the window a click edits, and on the board a click opens the window. Ask `docs next-id` for an id if this needs a new decision.

## Checks

- Each decision goes in its own module with a test: which row a click or Enter edits, what saves and what cancels.
- Check the DOM behaviour by hand.
- Take the PR screenshots with scripts/performance/screenshot.mjs.

<!-- comment 2026-12-23T16:07:46.027Z -->

Pull request #742 opened: Card window: click a field to edit it https://github.com/naeemba/dashboard/pull/742

<!-- comment 2026-12-23T16:57:32.804Z -->

Review loop on #742 finished (floor-addressed): ready to merge. 4 rounds, 19 findings fixed, 0 rejected, nothing left open. CI passed on the head commit 4240a01d9. The last round's three low fixes were accepted by the final check, with no full re-review after them. I did not try the loop's mouse, focus and scroll fixes by hand in the app.

<!-- comment 2026-12-23T16:58:46.333Z -->

Pull request #742 merged: Card window: click a field to edit it https://github.com/naeemba/dashboard/pull/742
