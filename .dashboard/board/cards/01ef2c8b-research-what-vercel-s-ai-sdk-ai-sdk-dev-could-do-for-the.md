---
id: 01ef2c8b-9107-454d-9562-882d706857b9
title: "Research: what Vercel's AI SDK (ai-sdk.dev) could do for the dashboard"
column: Backlog
order: 23
priority: medium
parent: null
createdAt: 2026-12-22T11:01:32.867Z
updatedAt: 2026-12-22T11:01:32.867Z
---

The user asked for a deeper look at the AI SDK (npm 'ai', https://ai-sdk.dev/) for anything useful to the Dashboard app. Research only, no code. Read its docs (core generateText/streamText, tools, agents, structured output, MCP client, UI hooks, AI Gateway, providers) and judge each against what the app does today: Claude Code sessions in panes, the Claude screen (src/renderer/chat), the manager, jobs, board, browser. For each candidate: what it would replace or add, a concrete example of what the person would see, the cost (dependency weight, an API key/billing path separate from Claude Code's subscription, Electron main vs renderer), and a verdict. Also say plainly where it does not fit. Cite the doc page per claim. Result as a comment on this card, then move the card to Done.
