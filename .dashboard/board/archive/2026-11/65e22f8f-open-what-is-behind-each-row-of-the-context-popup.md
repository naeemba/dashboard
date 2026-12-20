---
id: 65e22f8f-182d-457a-a1d9-356d41a6ffc6
title: Open what is behind each row of the context popup
column: Done
order: 169
priority: medium
parent: null
branch: work-board-card-65e22f8f-182d-457a-a1d9-356
pullRequest: 214
createdAt: 2026-11-05T14:52:35.071Z
updatedAt: 2026-11-05T15:45:31.277Z
finishedAt: 2026-11-05T15:45:31.277Z
---

The context popup (PR #180, src/renderer/app/anchored-popup.ts, src/shared/chat/chat-context.ts) lists categories, memory files and MCP tools, but its rows do nothing. Enter or a click on a row should show what is behind it:
- a memory file (CLAUDE.md, a memory file) opens in the drawer's doc viewer (PR #162 viewer; it reads only allowed roots, so widen docs:read to the memory file paths the measure named, nothing else);
- the MCP tools row or a server opens a list of that server's tools with their tokens, biggest first;
- skills and custom agents rows list them by size;
- the messages row lists the conversation's largest turns (by the usage the transcript already has), Enter jumps to that entry.
Keyboard first: arrows walk, Enter opens, Escape goes back a level. The shaping is a tested module (workflow-rule-2). Help and docs/chat updated.

<!-- comment 2026-11-05T15:45:31.277Z -->

Shipped in PR #214: context popup rows open a level down (memory file in the doc viewer via docs:read limited to measured memory paths, MCP servers and their tools, skills, custom agents, largest turns with Enter jumping to the prompt); Escape goes back a level.
