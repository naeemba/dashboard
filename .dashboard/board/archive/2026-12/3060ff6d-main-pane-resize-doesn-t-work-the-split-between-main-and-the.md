---
id: 3060ff6d-77b5-4381-98e1-2f7cfa084a82
title: "Main pane resize doesn't work: the split between main and the worker panes can't be dragged"
column: Done
order: 781
priority: medium
parent: null
branch: main-pane-resize-doesn-t-work-the-split-bet
pullRequest: 783
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-25T17:48:20.964Z
updatedAt: 2026-12-25T18:26:22.086Z
finishedAt: 2026-12-25T18:26:17.433Z
---

Benyamin, on build 2.86.0+cf0cefa8d8c3 (macOS): 'this main pane is not resizable! please fix that'. He means the project page's left main pane beside the worker panes. It was believed to already work: dragging the line between them, or Alt+= / Alt+- in main. For him it doesn't. Find out why. Possible causes: the drag handle is missing, too thin, or covered by a layer (the new Cmd+J panel from #780, the drawer edge, the browser's native view); the edge-size/resize-edge refactor in #780 broke it; or the keys don't reach the app. Fix the cause so both drag and keys work. Note it in the help blurb or docs only if the behaviour changes. Check it by hand in the app with the screenshot script.

<!-- comment 2026-12-25T17:56:18.199Z -->

Pull request #783 opened: Fix the line between main and the workers not dragging https://github.com/naeemba/dashboard/pull/783

<!-- comment 2026-12-25T18:03:26.104Z -->

Cause: the split's drag handle had a grid column but no row, so it sat in a second row, 0px tall, since afb4d7702 (2026-12-15). Not #780. Alt+= / Alt+- in main already worked on this build when tested. Fixed with `grid-row: 1` in #783; the drag was checked before and after in a demo instance on macOS.

<!-- comment 2026-12-25T18:26:17.276Z -->

Pull request #783 merged: Fix the line between main and the workers not dragging https://github.com/naeemba/dashboard/pull/783

<!-- comment 2026-12-25T18:26:21.968Z -->

Pull request #783 merged: Fix the line between main and the workers not dragging https://github.com/naeemba/dashboard/pull/783
