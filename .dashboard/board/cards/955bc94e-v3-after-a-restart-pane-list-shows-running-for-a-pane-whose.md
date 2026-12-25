---
id: 955bc94e-d6be-486b-9fd4-761c32ee1e6b
title: "v3: after a restart, pane list shows running for a pane whose agent was stopped"
column: Review
order: 6
priority: medium
milestone: v3
parent: null
branch: v3-after-a-restart-pane-list-shows-running
pullRequest: 791
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T17:22:49.904Z
updatedAt: 2026-12-25T22:02:36.621Z
---

Found with #782, for every agent of the runner: main would wait for a worker that is not working. Reproduce with the stand-in agent, then fix where the state is read back.

<!-- comment 2026-12-25T21:51:58.956Z -->

Another card on what the app says of an agent's state is worked on at the same time (955bc94e: running after a restart, agents of the runner; 31af3601: ended while still at work, terminal panes). Reproduce first in a separate copy of the app, stay on your own case, and say so on the card if both turn out to have one cause.

<!-- comment 2026-12-25T22:02:36.189Z -->

Pull request #791 opened: Bring a runner's pane back from a restart in the state it was in https://github.com/naeemba/dashboard/pull/791
