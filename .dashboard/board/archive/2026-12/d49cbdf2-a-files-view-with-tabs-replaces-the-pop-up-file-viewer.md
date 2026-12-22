---
id: d49cbdf2-dc62-417f-b637-5470a42fef50
title: A Files view with tabs replaces the pop-up file viewer, keeping each project's open files and places
column: Done
order: 16.955223880597014
priority: high
parent: null
branch: a-files-view-with-tabs-replaces-the-pop-up
pullRequest: 677
createdAt: 2026-12-20T18:40:46.302Z
updatedAt: 2026-12-20T19:34:45.050Z
finishedAt: 2026-12-20T19:34:45.050Z
---

The file viewer is a pop-up: opening another project means closing it, and coming back means reopening the file and finding the place again (user, 2026-12-20). Replace it with a Files view on each project's page, with tabs.

Want:
- A project view (keys-rule-1: a row in PROJECT_MODES and ACTIONS, a view in page.ts, focusMode, modeLabel, help.ts name and blurb) holding one tab per open file, read only, drawn by the existing viewer (text, Markdown, images, unshown reasons).
- Each project keeps its own tabs, the active tab and each tab's scroll position across project switches and an app restart.
- The Explorer, Ctrl+P quick open, chat file links and `path:line` open a file into a tab, or switch to its tab when open; `:line` scrolls there.
- Keyboard first: next/previous tab, close tab, reopen closed tab, all rows in actions.ts (keys-rule-2).
- nvim stays as it is for now; whether to replace it with Monaco editing is decided after this lands.
- Decisions (tab list add/close/order, restore of positions) in a module with a test; the view checked by hand.

Docs: the drawer feature README, a decision entry superseding the pop-up viewer; screenshots via scripts/performance/screenshot.mjs.

<!-- comment 2026-12-20T19:12:43.116Z -->

Pull request #677 opened: A Files view of tabs replaces the pop-up file viewer, kept per project https://github.com/naeemba/dashboard/pull/677

<!-- comment 2026-12-20T19:34:08.389Z -->

Review loop converged, ready to merge. 2 rounds, 9 findings fixed, none rejected, nothing left open; CI green on the head commit (30ced5f37). No round changed the scope or design.

<!-- comment 2026-12-20T19:34:44.937Z -->

Pull request #677 merged: A Files view of tabs replaces the pop-up file viewer, kept per project https://github.com/naeemba/dashboard/pull/677
