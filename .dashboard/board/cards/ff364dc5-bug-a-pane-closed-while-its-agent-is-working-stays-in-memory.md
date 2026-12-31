---
id: ff364dc5-38b6-496b-b73a-3108085299f2
title: "[Bug] A pane closed while its agent is working stays in memory until the window reloads"
column: Ship
order: 0
priority: high
parent: null
branch: bug-a-pane-closed-while-its-agent-is-workin
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T12:12:57.950Z
updatedAt: 2026-12-31T14:05:59.514Z
---

- What happens: you close a worker pane in the middle of a turn, or while a job or task it waits on still runs. Its whole conversation stays in memory until the window reloads. The same happens when you see a worker working, go to another project, it finishes there, and its pane closes before you look at it again. What should happen: a closed pane's conversation is let go.
- How to see it: read from the code, not measured. Close a pane mid-turn in a demo app (never the running one), take a heap snapshot, and look for its screen.
- Cause: a one-second setInterval that only a later draw stops. A closed or out-of-view screen's paints are held back (src/renderer/chat/chat-paint-gate.ts), so that draw never comes. The task strip's timer draws itself and keeps finding the task running.
- Where: src/renderer/chat/chat-live-line-view.ts:58 (every agent's screen) and src/renderer/chat/chat-task-strip.ts:114 (the Claude Code screen only).
- Likely fix: each timer's tick clears its own interval when its element is no longer in the page (!element.isConnected).
- Order: a different cause from the one being fixed in #880 (the workers watcher in chat-workers-view.ts). Both are needed before every closed pane is let go. It was there before #880.
- Found in: https://github.com/naeemba/dashboard/pull/880
