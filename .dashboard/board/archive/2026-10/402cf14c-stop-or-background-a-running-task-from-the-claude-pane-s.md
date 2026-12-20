---
id: 402cf14c-e128-4f04-bc92-39af28bcf547
title: Stop or background a running task from the Claude pane's task strip
column: Done
order: 79
priority: medium
parent: null
branch: work-board-card-402cf14c-e128-4f04-bc92-39a
pullRequest: 109
updatedAt: 2026-10-31T22:44:37.912Z
finishedAt: 2026-10-31T22:44:37.912Z
---

Claude Code: Ctrl+B backgrounds Bash and agents, a key stops subagents, /tasks shows an output tail. SDK: backgroundTasks(id?) (sdk.d.ts:3324), stopTask (3309); get_task_output (4361) is control-only, unverified on Query. Pane: chat-task-strip.ts only lists. Size M.

<!-- comment 2026-10-31T22:44:37.912Z -->

Shipped in PR #109: the task strip picks a task with Alt+T, stops it with Alt+X and backgrounds it with Alt+B (chat-decision-5). Version 2.12.0.
