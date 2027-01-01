---
id: b483e66e-5808-4b0d-8d3f-c24d3c72ff99
title: A file link in an agent's conversation opens the file behind the sheet
column: Ship
order: 3
priority: medium
parent: null
branch: a-file-link-in-an-agent-s-conversation-open
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-30T14:44:09.759Z
updatedAt: 2027-01-01T15:42:47.494Z
---

A plain click on a file link in an agent's conversation switches the page to its Files view under the sheet, so nothing seems to happen until the sheet is closed. In src/renderer/chat/chat-agents-view.ts, openFile does not close the sheet first, as a pane link in the same handler does. It was like this before #860.

Issue: https://github.com/naeemba/dashboard/issues/863
Review: https://github.com/naeemba/dashboard/pull/860#discussion_r5099314219
