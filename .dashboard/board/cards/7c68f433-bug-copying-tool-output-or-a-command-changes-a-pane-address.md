---
id: 7c68f433-23f7-46e7-9ebe-b4bbe84156f5
title: "[Bug] Copying tool output or a command changes a pane address in it"
column: Backlog
order: 148
priority: low
parent: null
createdAt: 2026-12-31T15:02:50.299Z
updatedAt: 2026-12-31T15:02:50.299Z
---

- **What happens:** a command or an output on a chat screen holds `dashboard://pane/2:1`. Copy it with its copy button and paste: you get `pane 2:1`, which is not an address. It should paste as written.
- **How to see it:** have an agent run a command that prints `dashboard://pane/2:1`, unfold it in the chat, press the copy button on the output, and paste.
- **Where:** `src/renderer/chat/chat-entries.ts`. `preformatted()` runs `linkPanes` before `withCopy` reads the text. It serves tool input and output, job cards, shell output and hook errors.
- **Fix:** the copy button takes the text before `linkPanes` changes it. Ordinary code blocks and mermaid blocks already do this in #884 (`markdownInto`).
- **Found in:** the review of https://github.com/naeemba/dashboard/pull/884. The bug is older than it.

**After:** #884.
