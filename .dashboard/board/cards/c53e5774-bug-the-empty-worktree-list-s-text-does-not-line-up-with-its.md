---
id: c53e5774-5984-43fe-b16d-8f475445e12c
title: "[Bug] The empty worktree list's text does not line up with its heading"
column: Ship
order: 1
priority: low
milestone: v3
parent: null
branch: bug-the-empty-worktree-list-s-text-does-not
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2027-01-01T17:25:00.410Z
updatedAt: 2027-01-01T17:25:59.412Z
---

- What happens: with no worktrees, the text "Nothing in flight. A card moved into a column with an instruction starts one." does not start at the same left edge as the heading "Worktrees (0)". It should line up with it.
- How to see it: open the worktree list with no worktree in flight.
- Likely cause, read from the code and not seen in the app: a list in a dialog reaches 10px past the text on each side (`.dialog-body > ul` in `src/renderer/app/dialogs.css`), and its rows have 10px of padding to make up for it. The empty text is inside that list with no side padding, so it starts 10px left of the heading.
- Where: `.worktrees-empty` in `src/renderer/ship/worktrees.css`, drawn in `src/renderer/ship/worktree-view.ts`
