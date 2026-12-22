---
id: 36c442fd-b114-4a60-a0eb-56107e5c2ba9
title: "The drawer (Sessions & files) is resizable: drag its right edge or use keys, and its width is kept"
column: Done
order: 715
priority: medium
parent: null
branch: the-drawer-sessions-files-is-resizable-drag
pullRequest: 704
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-22T10:38:22.897Z
updatedAt: 2026-12-22T12:37:25.461Z
finishedAt: 2026-12-22T12:37:25.461Z
---

Benyamin (2026-12-22): the left drawer opens at one fixed width and cannot be resized. Make it resizable by dragging its right edge (like pane edges) and by keys (keyboard first: a row in src/shared/keys/actions.ts, help.ts updated), with a sensible min and max so the page keeps room. The width is remembered across launches. Panes are re-measured as the width changes (see drawer-decisions about measuring on open/close). Docs: docs/drawer/README.md.

<!-- comment 2026-12-22T10:52:04.028Z -->

Pull request #704 opened: The drawer is resizable: drag its right edge or Alt+= / Alt+-, and its width is kept https://github.com/naeemba/dashboard/pull/704

<!-- comment 2026-12-22T12:37:25.397Z -->

Pull request #704 merged: The drawer is resizable: drag its right edge or Alt+= / Alt+-, and its width is kept https://github.com/naeemba/dashboard/pull/704
