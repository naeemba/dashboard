---
id: c20d6e68-6b5b-4cfb-8764-d50cad8f5e7c
title: "Copy and paste in a pane on Linux: Ctrl+Shift+C and Ctrl+Shift+V"
column: Done
order: 178
priority: medium
parent: null
branch: linux-pane-copy
pullRequest: 74
createdAt: 2026-10-12T11:15:05.802Z
updatedAt: 2026-11-06T14:39:23.739Z
finishedAt: 2026-11-06T14:39:23.739Z
---

On Linux the page sees Ctrl+C before the Edit menu does, and xterm takes it as SIGINT, so copying out of a pane only works from Edit > Copy. Ctrl+Shift+C also arrives as ^C. Bind Ctrl+Shift+C and Ctrl+Shift+V on non-mac as terminal actions.

<!-- comment 2026-10-12T11:19:09.662Z -->

PR #74: Ctrl+Shift+C / Ctrl+Shift+V copy and paste in a pane off a mac, as terminal-copy and terminal-paste rows. Mac unbound, Cmd keys reach the menu. Version 1.12.0. Not run in the app.
