---
id: d8296f4b-1726-4e13-95f1-5202bac16421
title: A failure raised while a PDF loads is held and never shown on the bar
column: Backlog
order: 47
priority: low
parent: null
createdAt: 2026-12-24T22:17:14.823Z
updatedAt: 2026-12-24T22:17:14.823Z
---

A failure raised while a PDF loads in the window is held and not shown until the page reloads.

`failures.say` in `src/main/main.ts` asks `webContents.isLoading()`, which is also true while a frame inside the page loads. The message is held, and only the page's own load drains what is held, so a worktree removal that fails while a PDF opens is never said on the bar.

`isLoadingMainFrame()` is the question that line means. Measured in Electron 45.5.0 with a slow iframe added to a loaded page: `isLoading()` true, `isLoadingMainFrame()` false.

Issue: https://github.com/naeemba/dashboard/issues/757
Review: https://github.com/naeemba/dashboard/pull/751#discussion_r5050595233
