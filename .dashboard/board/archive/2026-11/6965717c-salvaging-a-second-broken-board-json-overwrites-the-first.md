---
id: 6965717c-5e25-4252-ac22-f3d2ea7c2818
title: Salvaging a second broken board.json overwrites the first board.json.broken
column: Done
order: 245
priority: low
parent: null
branch: salvaging-a-second-broken-board-json-overwr
pullRequest: 305
createdAt: 2026-11-04T12:22:56.000Z
updatedAt: 2026-11-16T11:50:11.399Z
finishedAt: 2026-11-16T11:50:11.399Z
---

readBoardFile in src/main/board/board-store.ts:452-455 renames a board.json that will not parse to the fixed name board.json.broken. If board.json breaks a second time, the second rename replaces the first damaged copy, and that first copy may be the one that still holds the cards. Fix: pick a name that is not taken yet. Issue: https://github.com/naeemba/dashboard/issues/207 Review: https://github.com/naeemba/dashboard/pull/206#discussion_r4467374866

<!-- comment 2026-11-09T16:44:17.873Z -->

Tracks issue #207 (https://github.com/naeemba/dashboard/issues/207), together with d7a6fca8. Still open on main as of ad100b60.

<!-- comment 2026-11-16T11:31:55.510Z -->

From main-dashboard: build the fix at the root, with a test for the decision. Tests must be Windows-safe (path.join, or a win32 guard). Run pnpm test, typecheck and lint. If the card references a GitHub issue, the PR says 'Closes #N'. Do not bump the version.

<!-- comment 2026-11-16T11:36:27.428Z -->

Pull request #305 opened: Board: a second broken board.json no longer overwrites the first set-aside copy https://github.com/naeemba/dashboard/pull/305

<!-- comment 2026-11-16T11:49:08.298Z -->

Review loop on PR #305: converged, ready to merge. Merged main in (card-file conflict, kept main's state, 77c2a459). 1 round: 2 low findings fixed in 0eefb398 (rename-failure tests now mock node:fs instead of a read-only folder; setAsidePath/BROKEN_SUFFIX moved out of the board module). No re-review after that last fix commit. CI 5/5 passed on 0eefb398. Nothing open.

<!-- comment 2026-11-16T11:50:11.379Z -->

Pull request #305 merged: A second broken board.json or worktrees.json no longer overwrites the first set-aside copy https://github.com/naeemba/dashboard/pull/305
