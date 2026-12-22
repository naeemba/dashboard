---
id: b0704842-dc6d-471d-aed4-a5d80e7e02c1
title: "Drawer: push the panes aside, docs as a tree, read docs in a full-screen markdown viewer"
column: Done
order: 16.119402985074625
priority: high
parent: null
branch: work-board-card-b0704842-dc6d-471d-aed4-a5d
pullRequest: 162
createdAt: 2026-11-01T18:24:02.184Z
updatedAt: 2026-11-01T18:50:55.494Z
finishedAt: 2026-11-01T18:50:55.494Z
---

Follow-up to PR #161, from using it.

1. Layout: the open drawer pushes the page to the right, the panes resize; it no longer lies over them. Closed, it takes no room.
2. Docs as a tree: directories are rows that open and close (arrow keys, Enter, and the usual Left/Right to collapse and expand), not every file listed flat. The filter still finds files across closed directories.
3. Opening a doc: Enter or a click shows the file rendered as markdown in a full-screen viewer, the way a click on an image in the chat opens it full screen, so it reads properly (tables, code, images). Esc closes it. A row at the top, Edit, opens the file in the project's nvim; it is reachable from the keyboard too.
