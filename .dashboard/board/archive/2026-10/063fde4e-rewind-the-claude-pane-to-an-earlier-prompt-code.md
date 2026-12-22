---
id: 063fde4e-0348-4b14-9e0c-c904b7e31bb2
title: "Rewind the Claude pane to an earlier prompt: code, conversation or both"
column: Done
order: 16.069651741293534
priority: high
parent: null
branch: work-board-card-063fde4e-0348-4b14-9e0c-c90
pullRequest: 106
updatedAt: 2026-10-31T22:35:28.992Z
finishedAt: 2026-10-31T22:35:28.992Z
---

Claude Code: Esc Esc or /rewind restores code, conversation, or both, and can summarize from or up to a prompt (code.claude.com/docs/en/checkpointing). SDK: enableFileCheckpointing (sdk.d.ts:1745), rewindFiles(uuid,{dryRun}) (3218), resumeSessionAt (2153) for the conversation half. Pane: option not set in chat-sessions.ts:196-218. Size L.

<!-- comment 2026-10-31T22:35:28.992Z -->

Merged in PR #106: /rewind lists prompts, restores code (rewindFiles with checkpointing on), conversation (forked resumeSessionAt) or both. Left out: summarize, Esc Esc.
