---
id: f54d7a16-3a49-40e2-bed1-454e80961c1c
title: Split chat-view.ts under the 600-code-line limit
column: Done
order: 100
priority: low
parent: null
branch: work-board-card-f54d7a16-3a49-40e2-bed1-454
pullRequest: 130
updatedAt: 2026-11-01T00:32:53.113Z
finishedAt: 2026-11-01T00:32:53.113Z
---

638 code lines now. Seam: move send()'s dispatch of the screen's own commands (the screenCommand branches) into a module beside chat-screen-commands.ts. Wait until the cards editing chat-view.ts in parallel have merged. Raised in review of PR #128: https://github.com/naeemba/dashboard/pull/128#discussion_r4433728620

<!-- comment 2026-11-01T00:23:49.789Z -->

PR #130: chat-view.ts 695 → 573 code lines; screen-command dispatch in chat-screen-dispatch.ts, attachments in chat-attachments.ts. renderer.ts (608) left, noted in docs/app.

<!-- comment 2026-11-01T00:32:53.113Z -->

Shipped in PR #130: chat-view.ts split into chat-screen-dispatch.ts, chat-screen-commands.ts and chat-attachments.ts; version 2.32.1.
