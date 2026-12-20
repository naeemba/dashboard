---
id: 500744c0-85ce-42ef-9261-9fdd87430e69
title: Open a subagent in the Claude pane to see its own steps
column: Done
order: 80
priority: medium
parent: null
branch: work-board-card-500744c0-85ce-42ef-9261-9fd
pullRequest: 107
updatedAt: 2026-10-31T22:47:41.965Z
finishedAt: 2026-10-31T22:47:41.965Z
---

Claude Code: the transcript and agent view show a subagent's own steps. SDK: getSubagentMessages (sdk.d.ts:963), forwardSubagentText (1921), agentProgressSummaries (2134). Pane: subagent messages are dropped (chat-transcript.ts:223); the task strip shows a summary only. Size M.

<!-- comment 2026-10-31T22:47:41.965Z -->

Shipped in PR #107: unfolding an Agent call lists the subagent's own text and tool calls, a skill it loaded as one line, a nested subagent indented under its line. Thinking stays out of a subagent's steps.
