---
id: adb20872-1e73-4c27-969c-cc50a9e258e7
title: Hidden workers' corner buttons stay clickable over a zoomed pane
column: Done
order: 559
priority: low
parent: null
branch: hidden-workers-corner-buttons-stay-clickabl
createdAt: 2026-12-15T12:16:08.336Z
updatedAt: 2026-12-19T20:29:26.638Z
finishedAt: 2026-12-19T20:29:26.638Z
---

While a pane is zoomed, every other worker's fold and close buttons (.pane-controls, z-index 2, opacity 0) sit above the zoomed pane (z-index 1) and take clicks: a click near the top right of the zoomed view can fold or ask to close a worker you cannot see. Fix: hide .pane-controls on the non-zoomed panes while the view is zoomed. Issue: https://github.com/naeemba/dashboard/issues/640 Review: https://github.com/naeemba/dashboard/pull/637#pullrequestreview-6350819513

<!-- comment 2026-12-19T20:28:26.063Z -->

Stopped before a pull request: already fixed on main. Commit 1bbee3d1 (#638, 2026-12-15) gave '.workers > .pane, .main-chat' 'isolation: isolate' (src/renderer/app/index.css:704-707, its comment names the zoomed pane). Each pane is now its own stacking context, so a hidden worker's .pane-controls (z-index 4) stacks inside its pane, under the zoomed pane (z-index 1). Checked with the real index.css in the project's browser: zoomed view, elementFromPoint at a hidden worker's fold button. With the isolation it hits the zoomed pane. With isolation: auto on that worker it hits the hidden button, which is the bug. No change needed. Issue #640 can be closed against #638.
