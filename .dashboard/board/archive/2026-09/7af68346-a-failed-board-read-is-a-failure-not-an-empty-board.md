---
id: 7af68346-5bee-4566-b99c-13f9f02972e2
title: A failed board read is a failure, not an empty board
column: Done
order: 16.970149253731343
priority: medium
parent: null
branch: board-read-failure-is-a-failure
pullRequest: 46
createdAt: 2026-09-16T09:32:05.293555Z
updatedAt: 2026-09-16T09:36:19.180521Z
finishedAt: 2026-09-16T09:36:19.180521Z
---

readBoard turns every reason readFileSync can throw into a board with no cards. A missing file is right -- that is "no board yet". An EMFILE with five ptys and an editor open per project, an EIO off a network folder, a permission that changed underneath, are not: the board draws empty with nothing in the status bar, and the next card you type is written whole over the forty that are still on disk.

Only ENOENT is an empty board. Everything else throws, the way readNotes already does. board-view's readAgain has the catch that reports it -- "Board not opened: ..." with render() still running on the board in memory, so the cards stay on screen.

GitHub issue #45.

Shipped in PR #46. readBoard rethrows anything that is not ENOENT. board:read reaches readAgain's catch, which leaves the cards on screen; commitShipMove reaches runShip's, which says "ship failed: ...". The `board` command had nowhere to put it, so its body now runs inside one try that writes a line to stderr and exits 1 -- that covers writeBoard too, which was stack-tracing for the same reasons.

Out of scope and noted on the PR: readWorktrees has the same defect and main.ts writes its result straight back, so a failed read truncates worktrees.json on launch with no card needed.
