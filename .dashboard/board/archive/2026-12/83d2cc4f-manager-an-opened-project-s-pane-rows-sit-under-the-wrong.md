---
id: 83d2cc4f-afa2-48d0-ab3a-77e64f995176
title: "Manager: an opened project's pane rows sit under the wrong column headers"
column: Done
order: 16.960199004975124
priority: high
parent: null
branch: manager-an-opened-project-s-pane-rows-sit-u
pullRequest: 684
createdAt: 2026-12-21T13:20:30.270Z
updatedAt: 2026-12-21T13:52:45.351Z
finishedAt: 2026-12-21T13:52:19.337Z
---

Found by the manager redesign research (card a6f82c29), 2026-12-21: in a demo shot of the manager page with a project opened, a pane row's age ("just now") sits under the STATUS header and its memory under TOKENS. The cells and headers are out of step; cause not traced.

Want: each pane and worktree row's cells line up under their own headers (manager-view.ts and the group heads), at the default window size and when the window narrows. Find the cause (a cell added or dropped in one row kind, or headers built from a different list) and fix it where both are decided, so the headers and the cells come from one list. A test on that list if it is a module. Before and after screenshots via scripts/performance/screenshot.mjs.

Docs: docs/manager/README.md if it describes the columns.

<!-- comment 2026-12-21T13:44:16.984Z -->

Pull request #684 opened: Line the manager's column names up over their own cells https://github.com/naeemba/dashboard/pull/684

<!-- comment 2026-12-21T13:44:40.156Z -->

Pull request #684 opened: Line the manager's column names up over their own cells https://github.com/naeemba/dashboard/pull/684

<!-- comment 2026-12-21T13:51:18.124Z -->

Review loop converged in 1 round with no findings; CI passed on the head commit. Converged, ready to merge.

<!-- comment 2026-12-21T13:52:19.295Z -->

Pull request #684 merged: Line the manager's column names up over their own cells https://github.com/naeemba/dashboard/pull/684

<!-- comment 2026-12-21T13:52:45.262Z -->

Pull request #684 merged: Line the manager's column names up over their own cells https://github.com/naeemba/dashboard/pull/684
