---
id: c53e5774-5984-43fe-b16d-8f475445e12c
title: "[Bug] The empty worktree list's text does not line up with its heading"
column: Doing
order: 0
priority: low
milestone: v3
parent: null
branch: bug-the-empty-worktree-list-s-text-does-not
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2027-01-01T17:25:00.410Z
updatedAt: 2027-01-01T17:26:24.040Z
---

- What happens: with no worktrees, the text "Nothing in flight. A card moved into a column with an instruction starts one." does not start at the same left edge as the heading "Worktrees (0)". It should line up with it.
- How to see it: open the worktree list with no worktree in flight.
- Likely cause, read from the code and not seen in the app: a list in a dialog reaches 10px past the text on each side (`.dialog-body > ul` in `src/renderer/app/dialogs.css`), and its rows have 10px of padding to make up for it. The empty text is inside that list with no side padding, so it starts 10px left of the heading.
- Where: `.worktrees-empty` in `src/renderer/ship/worktrees.css`, drawn in `src/renderer/ship/worktree-view.ts`

<!-- comment 2027-01-01T17:26:19.522Z -->

Spec check: no problems. Read from the code, not seen in the app. The cause holds: .dialog-body > ul has margin 0 -10px (src/renderer/app/dialogs.css), rows make up for it with padding 7px 10px, and .worktrees-empty (src/renderer/ship/worktrees.css) has padding 8px 0, so its text starts 10px left of the heading. Side padding of 10px on .worktrees-empty is enough, and matches the rows. The heading's left edge is its icon, which is where the rows line up too. The other empty line in a dialog list, .search-empty, is an li with the row padding, so it does not have this bug. No DOM tests here: check it with a screenshot of the demo app with no worktrees. No files changed, nothing to commit.

<!-- comment 2027-01-01T17:26:23.869Z -->

Ship passed: The spec is clear and its likely cause matches the code: .worktrees-empty lacks the 10px side padding the list's rows have. No open questions; nothing changed.
