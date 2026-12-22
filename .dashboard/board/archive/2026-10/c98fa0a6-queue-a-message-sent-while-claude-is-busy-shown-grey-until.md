---
id: c98fa0a6-0d0d-456a-a3a9-cf5515b60d3f
title: Queue a message sent while Claude is busy, shown grey until picked up
column: Done
order: 16.084577114427862
priority: high
parent: null
branch: work-board-card-c98fa0a6-0d0d-456a-a3a9-cf5
pullRequest: 114
updatedAt: 2026-10-31T23:14:50.091Z
finishedAt: 2026-10-31T23:14:50.091Z
---

Claude Code: Enter while busy queues the message, drawn grey until taken; it can be withdrawn. SDK: the CLI queues streamed input itself; cancel_async_message (sdk.d.ts:3991) is internal, unverified on Query. Pane: send() has no busy check (chat-view.ts:278) and main echoes the prompt as already sent (chat-sessions.ts:273). Size M.

<!-- comment 2026-10-31T22:40:56.632Z -->

PR #114: prompts sent while busy queue grey under the conversation, taken on command_lifecycle; Up in the empty box withdraws the last one. 2.10.0.

<!-- comment 2026-10-31T23:12:10.371Z -->

Shipped in PR #114: a message sent while Claude is busy waits grey in the session's queue until taken, Up in the empty box withdraws the last one, and the queue survives the session's own /clear. Version 2.21.0.

<!-- comment 2026-10-31T23:14:50.091Z -->

Version 2.22.0 after merging main again.
