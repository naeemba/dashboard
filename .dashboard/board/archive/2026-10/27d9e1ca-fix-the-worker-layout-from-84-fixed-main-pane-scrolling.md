---
id: 27d9e1ca-59bb-44a9-8006-d14ba2d11cdc
title: "Fix the worker layout from #84: fixed main pane, scrolling worker list, button and status row"
column: Done
order: 16.049751243781095
priority: high
parent: null
branch: fix-the-worker-layout-from-84-fixed-main-pa
pullRequest: 85
updatedAt: 2026-10-29T15:09:04.554Z
finishedAt: 2026-10-29T15:09:04.554Z
---

Found on first use of 1.19.0.

- Both the main pane and the worker list scroll. Main should stay fixed to the page height; only the worker list on the right scrolls.
- The worker list's scrollbar is not visible.
- The new-pane button sits after the last worker. It belongs top right.
- The row along the bottom of the app that showed different things is gone since #84. Bring it back.
