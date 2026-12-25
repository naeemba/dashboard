---
id: 31af3601-98f7-4df7-a936-ca0c5bf1e12c
title: pane start --terminal in a new pane often marks the agent as ended while it still runs
column: Backlog
order: 69
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T20:27:04.715Z
updatedAt: 2026-12-25T20:27:04.715Z
---

Seen in a demo copy of the app during the review of #786, not caused by it: 'killed by SIGHUP' is recorded for an agent that is still at work, so main would read the worker as over. Reproduce first, then look at whether 2.x has it too.
