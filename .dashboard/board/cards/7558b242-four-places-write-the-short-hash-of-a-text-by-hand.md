---
id: 7558b242-9b09-4611-b474-75c5438792fd
title: Four places write the short hash of a text by hand
column: Backlog
order: 50
priority: low
parent: null
createdAt: 2026-12-25T02:24:36.586Z
updatedAt: 2026-12-25T02:24:36.587Z
---

Use `hashed` from src/main/app/hashed.ts in nvim/nvim-remote.ts:76, board/board-store.ts:283, browser/browser-tabs.ts:125 and panes/pane-host-protocol.ts:54. Cost: the same line in five places. Keep each length, as the names on disk and of the sockets must not change.

Issue: https://github.com/naeemba/dashboard/issues/766
Review: https://github.com/naeemba/dashboard/pull/764#discussion_r5051794288
