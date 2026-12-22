---
id: 5ab46333-ccde-4921-b84a-1e8630dd8a96
title: Timestamp and model on each message in the Claude pane
column: Done
order: 609
priority: low
parent: null
branch: work-board-card-5ab46333-ccde-4921-b84a-1e8
pullRequest: 115
updatedAt: 2026-10-31T22:57:24.083Z
finishedAt: 2026-10-31T22:57:24.083Z
---

Claude Code: the transcript view shows timestamp and model per message and expands MCP calls. SDK: uuid and model are on messages. Pane: Alt+O unfolds one entry (actions.ts:543); tool output is cut at RESULT_LIMIT 20k chars. Size S.

<!-- comment 2026-10-31T22:57:24.083Z -->

Shipped in #115: grey line above each user and Claude text message with its time, the date on the first message of each day, and the model for Claude's (Claude Code's own <synthetic> notices get the time alone). Version 2.16.0. Not yet looked at in the running app.
