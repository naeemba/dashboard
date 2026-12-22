---
id: f8c8aca9-80a4-49bc-bbd5-0e2489720ca4
title: screenshot.mjs can type a prompt and set the window width, so a PR can show the Claude screen mid-task
column: Done
order: 704
priority: low
parent: null
branch: screenshot-mjs-can-type-a-prompt-and-set-th
pullRequest: 659
createdAt: 2026-12-19T18:26:57.363Z
updatedAt: 2026-12-19T20:24:26.502Z
finishedAt: 2026-12-19T20:24:26.502Z
---

The task-panel card (714fe711) could not take its before/after screenshots: screenshot.mjs presses key chords only, so the demo's main never starts background tasks, and the window is always weston's 1920x1080, so there is no narrow width. Wanted: a --type <text> step (Input.insertText, as run() in demo-instance.mjs does) and a --width <px>.

<!-- comment 2026-12-19T19:02:18.710Z -->

Pull request #659 opened: The screenshot script types text, waits and narrows the page https://github.com/naeemba/dashboard/pull/659

<!-- comment 2026-12-19T19:11:19.729Z -->

Review loop: converged, ready to merge. 1 round, 2 nits fixed (b9c36613 header no longer duplicates USAGE; 49f2f50d test refuses --width 900.5). Nothing open. CI passed on the head commit.

<!-- comment 2026-12-19T20:24:26.471Z -->

Pull request #659 merged: The screenshot script types text, waits and narrows the page https://github.com/naeemba/dashboard/pull/659
