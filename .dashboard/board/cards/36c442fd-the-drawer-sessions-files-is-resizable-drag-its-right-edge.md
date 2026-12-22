---
id: 36c442fd-b114-4a60-a0eb-56107e5c2ba9
title: "The drawer (Sessions & files) is resizable: drag its right edge or use keys, and its width is kept"
column: Doing
order: 4
priority: medium
parent: null
branch: the-drawer-sessions-files-is-resizable-drag
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-22T10:38:22.897Z
updatedAt: 2026-12-22T10:38:34.654Z
---

Benyamin (2026-12-22): the left drawer opens at one fixed width and cannot be resized. Make it resizable by dragging its right edge (like pane edges) and by keys (keyboard first: a row in src/shared/keys/actions.ts, help.ts updated), with a sensible min and max so the page keeps room. The width is remembered across launches. Panes are re-measured as the width changes (see drawer-decisions about measuring on open/close). Docs: docs/drawer/README.md.
