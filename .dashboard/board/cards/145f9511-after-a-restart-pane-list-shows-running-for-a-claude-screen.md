---
id: 145f9511-065f-43f8-9c7a-658bd836d660
title: After a restart, pane list shows running for a Claude screen or terminal worker that had finished
column: Doing
order: 5
priority: medium
parent: null
branch: after-a-restart-pane-list-shows-running-for
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T21:59:10.877Z
updatedAt: 2026-12-25T23:03:50.251Z
---

The same gap as 955bc94e, which fixed the agents of the runner: the state ledger (session-requests.ts) starts empty, and a pane with no entry reads as running, keeps its pool slot and is not closed by pane landed.

Read from the code, not reproduced yet. Claude screens: comeBack in screen-workers.ts knows whether the turn is over and can call atRest, but the screen host only says busy, not that a session is paused on background work, so a paused one would read as done. Terminals: nothing about the turn is saved (claude-resume.ts). workers-decision-1 names the limit.
