---
id: a8b4d2aa-9f26-43ed-ab23-5b28b6c0c053
title: "Main pane: a tested module splits the conversation into turns"
column: Doing
order: 0
priority: medium
parent: null
branch: main-pane-a-tested-module-splits-the-conver
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T11:20:48.536Z
updatedAt: 2026-12-22T11:22:34.168Z
---

Part of the main-pane summary view (research comment on card b5bdf4ea: concepts, mockups, sources). The user decided 2026-12-22: the summary view is the default, the choice remembered per screen. Step 1. A decision module (src/renderer/chat or src/shared/chat) that splits the Claude screen's conversation into turns: what the person asked (or the notice that woke main), the work in between (tool runs, commands, worker notices, with counts and duration), and main's last message of the turn. An open question or permission is its own item, never folded. Tests for each shape. No view change. Docs: docs/chat/README.md.
