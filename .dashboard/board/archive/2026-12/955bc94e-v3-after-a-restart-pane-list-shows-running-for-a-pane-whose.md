---
id: 955bc94e-d6be-486b-9fd4-761c32ee1e6b
title: "v3: after a restart, pane list shows running for a pane whose agent was stopped"
column: Done
order: 789
priority: medium
milestone: v3
parent: null
branch: v3-after-a-restart-pane-list-shows-running
pullRequest: 791
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T17:22:49.904Z
updatedAt: 2026-12-25T23:03:38.716Z
finishedAt: 2026-12-25T23:03:38.716Z
---

Found with #782, for every agent of the runner: main would wait for a worker that is not working. Reproduce with the stand-in agent, then fix where the state is read back.

<!-- comment 2026-12-25T21:51:58.956Z -->

Another card on what the app says of an agent's state is worked on at the same time (955bc94e: running after a restart, agents of the runner; 31af3601: ended while still at work, terminal panes). Reproduce first in a separate copy of the app, stay on your own case, and say so on the card if both turn out to have one cause.

<!-- comment 2026-12-25T22:02:36.189Z -->

Pull request #791 opened: Bring a runner's pane back from a restart in the state it was in https://github.com/naeemba/dashboard/pull/791

<!-- comment 2026-12-25T23:02:53.532Z -->

Review loop on #791 finished (floor-addressed) after 4 rounds: ready to merge. 15 findings addressed, 0 rejected, nothing open. CI passed on 2633f468c, no conflict with main. The last fix commit (2633f468c) had the final check, not a full re-review. The rounds went past the card: they also changed what main is told about a runner's pane that is paused, given a text around a restart, or given /new. Not merged.

<!-- comment 2026-12-25T23:03:38.550Z -->

Pull request #791 merged: Bring a runner's pane back from a restart in the state it was in https://github.com/naeemba/dashboard/pull/791
