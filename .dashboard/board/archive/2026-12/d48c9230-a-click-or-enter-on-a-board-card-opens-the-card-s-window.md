---
id: d48c9230-3a87-4629-b335-4853a228f6f6
title: A click or Enter on a board card opens the card's window, with its comments, instead of its title box
column: Done
order: 16.925373134328357
priority: high
parent: null
branch: a-click-or-enter-on-a-board-card-opens-the
pullRequest: 651
createdAt: 2026-12-19T18:16:28.162Z
updatedAt: 2026-12-19T18:39:21.548Z
finishedAt: 2026-12-19T18:39:21.548Z
---

The owner renamed a card twice by accident today. Clicking a card does what Enter does, and Enter opens the title box with the whole title selected (board-view.ts clickCard -> startEditing('title')). The next key typed then replaces the title: pressing Shift+O, the key for the card's window, turned the title into 'O'. The window (board-detail.ts, board-open) is also the only place comments show, so from the board a card's comments are out of reach without knowing Shift+O. The card in the column shows a '1 comment' line that does nothing when clicked.

Change:
- Enter, and so a click (conventions-rule-1), opens the card's window: its notes, parent, subtasks and comment trail. Editing the title moves to its own key, which is still in the window and on the board. Shift+O can go or stay as an alias.
- The 'N comments' line on a card opens the window scrolled to the comments.
- A title box never opens with its text selected from a click, so one stray key can't wipe a title.
- Update actions.ts rows, help.ts, the which-key strip and docs/board/README.md (keys-rule-2). Check that board decisions about Enter opening the title (docs/board/decisions.md) are superseded properly, with a new decision id.
Check by hand that the window opens from a click, from Enter and from the comment count, and that renaming still works from its new key.

<!-- comment 2026-12-19T18:26:22.623Z -->

Pull request #651 opened: Enter and a click open a card's window; t edits its title https://github.com/naeemba/dashboard/pull/651

<!-- comment 2026-12-19T18:36:38.207Z -->

Review loop converged, ready to merge. 1 round: one low finding (comments in board-view.ts and settings-view.ts still said a click opens the title box) fixed in d6a05792. Nothing open, CI green on the head commit. Still to do by hand: the window opens from a click, Enter and the comment count, and t renames.

<!-- comment 2026-12-19T18:39:21.466Z -->

Pull request #651 merged: Enter and a click open a card's window; t edits its title https://github.com/naeemba/dashboard/pull/651
