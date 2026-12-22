---
id: b96468cf-e580-4b57-8471-e4fb0b528869
title: Move replaceFile out of board-store into src/main/app/replace-file.ts
column: Done
order: 631
priority: low
parent: null
branch: work-board-card-b96468cf-e580-4b57-8471-e4f
pullRequest: 216
updatedAt: 2026-11-05T16:43:29.189Z
finishedAt: 2026-11-05T16:43:29.189Z
---

replaceFile is the app's general atomic write but lives in board/board-store.ts. notes-store.ts, worktree-store.ts, session-index-store.ts and chat-sessions.ts import a file helper from the board's store, and its comment ("every file the dashboard keeps about a project") no longer describes what it writes. Cost: anyone looking for how the app writes a file finds it under the board, and a change to it reads as a board change. Move it to src/main/app/replace-file.ts with its .tmp test beside it; writeBoard keeps calling it.

Issue: https://github.com/naeemba/dashboard/issues/177
Review: https://github.com/naeemba/dashboard/pull/175#discussion_r4437993801

<!-- comment 2026-11-05T16:19:16.158Z -->

Work done and pushed on work-board-card-b96468cf-e580-4b57-8471-e4f; checks pass. Draft PR not opened: gh pr create was refused by the session's permission check. Open it by hand, then move the card to Review with --pull-request.
