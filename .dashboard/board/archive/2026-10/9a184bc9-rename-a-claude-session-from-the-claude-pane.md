---
id: 9a184bc9-b9c1-4284-8bec-5e608c6ff59c
title: Rename a Claude session from the Claude pane
column: Done
order: 610
priority: low
parent: null
branch: work-board-card-9a184bc9-b9c1-4284-8bec-5e6
pullRequest: 122
updatedAt: 2026-10-31T23:03:19.774Z
finishedAt: 2026-10-31T23:03:19.774Z
---

Claude Code: /rename names the session, shown on the prompt bar. SDK: renameSession (sdk.d.ts:3347). Pane: /resume shows only the summary (chat-commands.ts:70). Size S.

<!-- comment 2026-10-31T23:03:19.774Z -->

Shipped in PR #122: /rename names the conversation and /resume lists it by that name; with no name or no conversation yet, it is refused.
