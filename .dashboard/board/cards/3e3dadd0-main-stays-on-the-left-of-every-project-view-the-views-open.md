---
id: 3e3dadd0-d4b4-43ee-a4c6-5eb321e338de
title: Main stays on the left of every project view; the views open beside it as tabs, with main collapsible
column: Doing
order: 0
priority: medium
milestone: v3
parent: null
branch: main-stays-on-the-left-of-every-project-vie
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-21T11:41:58.801Z
updatedAt: 2026-12-26T23:16:20.577Z
---

User's design, 2026-12-21: on a project page main's Claude screen is always on the left with a collapse button; Terminals (workers), nvim, Board, Notes, Browser and Files become tabs at the right end of the project row; the chosen one shows on the right. Today each of those views except Terminals replaces the whole page (showMode in src/renderer/app/page.ts).

Want:
1. Width: one key and the button collapse main so the right side is full width (today's look); again brings it back. The split line main/workers already keeps (`layout`, PaneLayout) becomes the split for every view, draggable. Main's collapsed state is remembered per view (the board can stay full while Files sits beside main) — main's pick; the user may say per project.
2. Keys: mode keys keep their names but change only the right side and focus it; the key of the view you are in still passes through (keys-rule-1). One new key moves the keyboard between main and the right side. Collapse and focus keys are rows in actions.ts and the help dialog (keys-rule-2).
3. Restore: each project keeps its right-side view, split width and collapsed state across project switches and restarts, in the layout the page already keeps.
4. The manager's page keeps its own layout; only project pages change.
5. The browser's native web view follows the right side's bounds when main collapses or the split moves (browser-rule-1 for anything floating); checked by hand.
- The layout rules (which view, collapsed per view, split clamp) in a module with a test (workflow-rule-2); screenshots via scripts/performance/screenshot.mjs.

Docs: docs/app (or panes) README, a decision entry for the layout.
