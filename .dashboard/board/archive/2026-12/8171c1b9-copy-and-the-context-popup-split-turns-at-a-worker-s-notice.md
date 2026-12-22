---
id: 8171c1b9-9f93-4ee0-b520-3aeff876549f
title: /copy and the context popup split turns at a worker's notice, as the summary view does
column: Done
order: 728
priority: medium
parent: null
branch: copy-and-the-context-popup-split-turns-at-a
pullRequest: 724
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T11:38:06.348Z
updatedAt: 2026-12-22T14:02:26.285Z
finishedAt: 2026-12-22T14:01:47.990Z
---

Follow-up from PR #707. `chat-turns.ts` `opensTurn` opens a turn on a worker's done report and the app's held-notices block; `replyText` (`/copy`) and the context popup's largest turns use only `startsTurn`. Example: you prompt "start it", main says "Started.", a worker reports, main says "#12 is in Review." The summary view shows two turns, but `/copy` copies both replies as one. Move `opensTurn` beside `startsTurn` in `src/shared/chat/chat-transcript.ts` and have `replyText` and `largestTurns` call it, with tests for what `/copy N` copies and how the popup counts turns.

<!-- comment 2026-12-22T13:47:47.841Z -->

Pull request #724 opened: Split turns for /copy and the context popup where the summary view does https://github.com/naeemba/dashboard/pull/724

<!-- comment 2026-12-22T13:48:26.063Z -->

Pull request #724 opened: Split turns for /copy and the context popup where the summary view does https://github.com/naeemba/dashboard/pull/724

<!-- comment 2026-12-22T14:01:11.572Z -->

Review loop converged in 2 rounds (4 fixes: noticeLine names notice turns in the context popup, comment tidy-ups in opensTurn and replyText, docs reflow), none rejected, nothing open. CI green on the head commit. Converged, ready to merge.

<!-- comment 2026-12-22T14:01:47.831Z -->

Pull request #724 merged: Split turns for /copy and the context popup where the summary view does https://github.com/naeemba/dashboard/pull/724

<!-- comment 2026-12-22T14:02:26.143Z -->

Pull request #724 merged: Split turns for /copy and the context popup where the summary view does https://github.com/naeemba/dashboard/pull/724
