---
id: 7f82c3d3-15b5-4694-a7bd-66031ee615d7
title: "unicode-bidi: plaintext skips worker Claude screens"
column: Done
order: 211
priority: medium
parent: null
branch: work-board-card-7f82c3d3-15b5-4694-a7bd-660
pullRequest: 263
createdAt: 2026-11-07T18:15:04.356Z
updatedAt: 2026-11-09T20:55:20.240Z
finishedAt: 2026-11-09T20:55:20.240Z
---

From #232: index.css:43 body *:not(.pane, .pane *) { unicode-bidi: plaintext } excludes the whole .pane, so a worker's Claude screen, which sits inside .pane, does not get it. Persian or Arabic prose there can lay out wrong while main's screen is right. Same fix as #232's scrollbar: exclude only .xterm, not the pane. CSS only; hand check with a Persian line in a worker screen.

<!-- comment 2026-11-09T15:31:43.061Z -->

PR #263: unicode-bidi plaintext now excludes only .xterm, not the whole pane, so a worker's Claude screen gets it. Hand check with a Persian line still to do.

<!-- comment 2026-11-09T20:55:20.240Z -->

Pull request #263 merged: Bidi plaintext reaches a worker's Claude screen https://github.com/naeemba/dashboard/pull/263
