---
id: 31af3601-98f7-4df7-a936-ca0c5bf1e12c
title: pane start --terminal in a new pane often marks the agent as ended while it still runs
column: Done
order: 787
priority: medium
milestone: v3
parent: null
branch: pane-start-terminal-in-a-new-pane-often-mar
pullRequest: 792
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T20:27:04.715Z
updatedAt: 2026-12-25T22:33:45.747Z
finishedAt: 2026-12-25T22:33:45.747Z
---

Seen in a demo copy of the app during the review of #786, not caused by it: 'killed by SIGHUP' is recorded for an agent that is still at work, so main would read the worker as over. Reproduce first, then look at whether 2.x has it too.

<!-- comment 2026-12-25T21:52:17.084Z -->

Another card on what the app says of an agent's state is worked on at the same time (955bc94e: running after a restart, agents of the runner; 31af3601: ended while still at work, terminal panes). Reproduce first in a separate copy of the app, stay on your own case, and say so on the card if both turn out to have one cause.

<!-- comment 2026-12-25T22:02:12.295Z -->

Reproduced in a demo copy (terminal agents started in new panes, stand-in claude): 5 of 60 starts logged 'killed by SIGHUP' and listed the pane idle while the agent ran. Cause: the pane host's exit for the plain shell the agent replaced arrives after the agent is spawned under the same key, and pane-host-client.ts took it for the agent's. In since 4714b7b66 (2026-11-02). 2.x has the same file, so the same bug: the fix needs copying there once merged. Not the cause of 955bc94e by reading: that one is agents of the runner, which have no pane-host shell.

<!-- comment 2026-12-25T22:05:29.100Z -->

Pull request #792 opened: An agent started in a new pane no longer reads as ended while it runs https://github.com/naeemba/dashboard/pull/792

<!-- comment 2026-12-25T22:32:13.650Z -->

#792 converged, ready to merge: 2 review rounds, 3 findings fixed, none rejected, none open, CI passed on 450e1dece. The design is unchanged. Known limit: on Windows with a pane host from before this change, a replaced shell that ended with 127 is still taken for a failed spawn. After the merge, 2.x needs the same fix copied over.

<!-- comment 2026-12-25T22:33:45.304Z -->

Pull request #792 merged: An agent started in a new pane no longer reads as ended while it runs https://github.com/naeemba/dashboard/pull/792
