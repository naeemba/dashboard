---
id: 3f24119e-96c1-42a1-8c7b-20b007363567
title: Branch the Claude pane's conversation, keeping the original
column: Done
order: 85
priority: medium
parent: null
branch: work-board-card-3f24119e-96c1-42a1-8c7b-20b
pullRequest: 112
updatedAt: 2026-10-31T23:00:30.789Z
finishedAt: 2026-10-31T23:00:30.789Z
---

Claude Code: /branch forks the conversation at this point. SDK: forkSession() (sdk.d.ts:862), option forkSession (1761). Pane: only /resume (chat-commands.ts:20). Size S.

<!-- comment 2026-10-31T22:39:49.154Z -->

PR #112: /branch [name] forks the conversation with forkSession and the page carries on in the copy; the original stays in /resume. Version 2.9.0. Not hand-checked in the app yet.

<!-- comment 2026-10-31T23:00:30.789Z -->

Shipped in PR #112: /branch carries on in a copy of the conversation and leaves the original in /resume. Version 2.17.0.
