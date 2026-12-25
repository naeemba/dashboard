---
id: 31af3601-98f7-4df7-a936-ca0c5bf1e12c
title: pane start --terminal in a new pane often marks the agent as ended while it still runs
column: Doing
order: 4
priority: medium
milestone: v3
parent: null
branch: pane-start-terminal-in-a-new-pane-often-mar
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T20:27:04.715Z
updatedAt: 2026-12-25T21:52:33.261Z
---

Seen in a demo copy of the app during the review of #786, not caused by it: 'killed by SIGHUP' is recorded for an agent that is still at work, so main would read the worker as over. Reproduce first, then look at whether 2.x has it too.

<!-- comment 2026-12-25T21:52:17.084Z -->

Another card on what the app says of an agent's state is worked on at the same time (955bc94e: running after a restart, agents of the runner; 31af3601: ended while still at work, terminal panes). Reproduce first in a separate copy of the app, stay on your own case, and say so on the card if both turn out to have one cause.
