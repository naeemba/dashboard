---
id: 461bb646-07c8-4827-ab06-c464a4710373
title: Worker screens die with the app; a terminal worker's Claude outlives it
column: Done
order: 183
priority: medium
parent: null
branch: work-board-card-461bb646-07c8-4827-ab06-c46
pullRequest: 226
createdAt: 2026-11-05T16:29:23.621Z
updatedAt: 2026-11-06T15:43:00.582Z
finishedAt: 2026-11-06T15:43:00.582Z
---

A terminal worker runs in the pane host's shell and keeps working through an app restart. A worker screen's Claude is a child of the app, so a restart ends the turn it was in; it comes back on its conversation (checked on the --screen trial) but only carries on from the next prompt. One of the two things that block making --screen the default (workers-decision-5).

<!-- comment 2026-11-06T15:43:00.582Z -->

Shipped in PR #226: worker screens' Agent SDK sessions run in a detached screen host (workers-decision-6), so a turn goes on through an app quit or restart and is taken back up when the project opens again. Shares socket code with the pane host through panes/host-socket.ts. Not done: Windows (worker screens there still die with the app), and no hand check in the real Electron app yet.
