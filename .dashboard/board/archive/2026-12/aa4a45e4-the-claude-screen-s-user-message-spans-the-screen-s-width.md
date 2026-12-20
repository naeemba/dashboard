---
id: aa4a45e4-e50d-4479-a39b-160ff9b270c5
title: The Claude screen's user message spans the screen's width, with no empty block beside it
column: Done
order: 553
priority: medium
parent: null
branch: the-claude-screen-s-user-message-spans-the
pullRequest: 650
createdAt: 2026-12-19T18:11:48.560Z
updatedAt: 2026-12-19T18:25:24.033Z
finishedAt: 2026-12-19T18:25:24.033Z
---

The owner's screenshot: their message box on the Claude screen leaves a wide empty dark block on its right (the box's width is capped, or it sits beside a reserved column), and it looks worse with right-to-left text. Make the user message take the full width of the transcript, the same as Claude's replies, keeping its timestamp, border and dir handling. Right-to-left text (Persian) should read right-aligned inside the full-width box with no empty block left over. Check it by hand at a narrow and a wide window, with English and Persian text, and add the screenshots to the pull request (node scripts/performance/screenshot.mjs).

<!-- comment 2026-12-19T18:17:21.073Z -->

Pull request #650 opened: Chat: a message you sent runs the whole width of its box https://github.com/naeemba/dashboard/pull/650

<!-- comment 2026-12-19T18:25:24.007Z -->

Pull request #650 merged: Chat: a message you sent runs the whole width of its box https://github.com/naeemba/dashboard/pull/650
