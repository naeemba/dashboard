---
id: 1f05e1bb-411e-4d68-badc-34463788fcc4
title: Readline editing keys in the Claude pane's box
column: Done
order: 612
priority: low
parent: null
branch: work-board-card-1f05e1bb-411e-4d68-badc-344
pullRequest: 127
updatedAt: 2026-10-31T23:22:36.341Z
finishedAt: 2026-10-31T23:22:36.341Z
---

Claude Code: Ctrl+W/K/U/Y, kill ring, undo, vim mode. Pane: plain textarea; modified keys pass through (chat-view.ts:360). Start with Ctrl+W/K/U/Y and the kill ring; vim mode out of scope. Mind the mode-keys hard rule. Size M.

<!-- comment 2026-10-31T23:22:36.341Z -->

Shipped in PR #127: readline kill and yank keys in the chat box (Ctrl+W, Ctrl+U, Ctrl+K, Ctrl+Y, Alt+Y). Version 2.25.0.
