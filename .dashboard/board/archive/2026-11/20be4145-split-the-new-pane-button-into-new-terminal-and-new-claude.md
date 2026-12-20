---
id: 20be4145-f571-4013-b407-f3906c999fcc
title: Split the new-pane button into New Terminal and New Claude
column: Done
order: 185
priority: medium
parent: null
branch: work-board-card-20be4145-f571-4013-b407-f39
pullRequest: 228
createdAt: 2026-11-07T12:51:21.965Z
updatedAt: 2026-11-07T13:42:26.094Z
finishedAt: 2026-11-07T13:42:26.094Z
---

Shipped in #228: the title row's new-pane button is New Terminal | New Claude. New Claude (terminal-add-claude, Ctrl+Shift+A) opens a worker pane as a Claude screen of yours in the project folder, empty until the first prompt, run in the screen host and back on its conversation after a restart. /clear, /resume, /branch and /rewind act on its own conversation; it reports to nobody. Rule in screen-owner.ts, refusal predicate keepsItsConversation in chat-sessions.ts, workers-decision-7. Not checked by hand in the app.
