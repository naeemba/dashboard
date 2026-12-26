---
id: e6e296e5-523f-4d6e-966c-1b4dd4f5728e
title: Workers covered by a zoomed pane still repaint while you type
column: Backlog
order: 79
priority: medium
parent: null
createdAt: 2026-12-25T22:35:40.419Z
updatedAt: 2026-12-25T22:35:40.420Z
---

A screen counts as in view while its IntersectionObserver says so, and that does not see a pane covered by another (`chat-log-view.ts`).

Zoom main with three workers streaming in the column, and type: all three still run their markdown every 80 ms and reveal every frame under your keys, with none of them visible. It is the lag of #726 by another way out of sight, it was there before #795.

Fix, in a follow-up: the zoom is `:focus-within` on `.view-terminals.zoom`, so the gate can also count a pane as covered when its view has `zoom` and the focus is in another pane of it. It needs a way back too: focus moving between panes and the zoom key both uncover one, and neither changes what the observer sees.

Issue: https://github.com/naeemba/dashboard/issues/798
Review: https://github.com/naeemba/dashboard/pull/795#discussion_r5057468728
