---
id: 8ca3c296-ffe9-4048-a322-bb911a4e67cc
title: "v3 look: app frame, side rail, status bar and pane headers"
column: Ship
order: 4
priority: high
milestone: v3
parent: null
branch: v3-look-app-frame-side-rail-status-bar-and
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-23T20:06:53.811Z
updatedAt: 2026-12-31T14:06:59.914Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Title row and project tabs, side rail, status bar
- 36px pane headers
- Terminal and worker panes: frames, folded panes, controls

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.
