---
id: 3e3dadd0-d4b4-43ee-a4c6-5eb321e338de
title: Main stays on the left of every project view; the views open beside it as tabs, with main collapsible
column: Cancelled
order: 49
priority: medium
milestone: v3
parent: null
branch: main-stays-on-the-left-of-every-project-vie
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-21T11:41:58.801Z
updatedAt: 2026-12-28T18:50:11.557Z
finishedAt: 2026-12-28T18:50:11.557Z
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

<!-- comment 2026-12-26T23:17:57.998Z -->

Stopped before writing code: #786 (diff panel beside the worker) changes the same functions, not only the same files.

Overlap with #786 (open, not a draft, checks green, merges cleanly with main)
- page.ts `screenOf`: #786 adds the diff panel as a second place that can hold the keyboard. This card makes main a place that holds it beside every view, so the same lines are rewritten.
- renderer.ts `focusMode`, `showPage` and the `terminal-move` case (right from the last worker now enters the diff panel): the same three this card changes.
- renderer.ts is at 599 of 600 lines on main, so this card must split it first. #786 already makes that split (session-keeper.ts moves save and restore out), and this card's restore work sits on it.
- Screen: #786 docks a panel at the right of the project page. With main always on the left that is three columns: main, the view, the changes.
#818 contains all of #786. Its own changes do not touch these functions.
The three "v3 look" branches in Doing have no commits yet. The Claude screen one may restyle main's card.

Plan
1. Refactor, no behaviour change: main's card moves out of the terminals view to the project page, so the page is main | split line | views. The manager keeps its own terminals view.
2. A new module with a test (view-layout.ts) decides: which view is on the right, main collapsed per view, the split clamp (reuses clampSplit and splitAt), and whether main or the right side has the keyboard.
3. `page.mode` stays the right side's view. A mode key shows that view and focuses it. From main, the key of the view already showing moves to the right side. On the right side it passes through (keys-rule-1).
4. Two new rows in actions.ts and the help dialog: collapse main, and move between main and the right side. Moving to a collapsed main opens it. Collapsing main while it has the keyboard moves the keyboard right.
5. Kept in the PaneLayout the session already saves: `split` as today, plus the list of views where main is collapsed. A layout saved before this has none, so main shows beside every view.
6. The title row's view buttons become the tabs at its right end, with the collapse button on main's header.
7. The browser's web view already follows its element through a ResizeObserver. Collapse and a drag of the split line are checked by hand.

Approach not taken: keep main inside the terminals view and move its element into whichever view is shown. Moving it in the DOM drops the keyboard and resets its scroll on every view change.

<!-- comment 2026-12-27T01:00:58.041Z -->

On hold by the person, back in Todo. #786 has merged, so what stopped the first run is gone: start from the plan above on the new main.

<!-- comment 2026-12-28T18:50:02.698Z -->

Replaced by five cards from the approved spec, docs/app/main-on-the-left-spec.md, in this order: 3268e960, c3b02cec, a86668f5, 3cc2d13a, 21907d38. Main's collapsed state is per project, not per view as written above.
