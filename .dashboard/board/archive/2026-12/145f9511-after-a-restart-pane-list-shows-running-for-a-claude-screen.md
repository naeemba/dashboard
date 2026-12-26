---
id: 145f9511-065f-43f8-9c7a-658bd836d660
title: After a restart, pane list shows running for a Claude screen or terminal worker that had finished
column: Done
order: 805
priority: medium
parent: null
branch: after-a-restart-pane-list-shows-running-for
pullRequest: 804
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T21:59:10.877Z
updatedAt: 2026-12-26T15:27:07.856Z
finishedAt: 2026-12-26T15:27:06.173Z
---

The same gap as 955bc94e, which fixed the agents of the runner: the state ledger (session-requests.ts) starts empty, and a pane with no entry reads as running, keeps its pool slot and is not closed by pane landed.

Read from the code, not reproduced yet. Claude screens: comeBack in screen-workers.ts knows whether the turn is over and can call atRest, but the screen host only says busy, not that a session is paused on background work, so a paused one would read as done. Terminals: nothing about the turn is saved (claude-resume.ts). workers-decision-1 names the limit.

<!-- comment 2026-12-25T23:33:20.207Z -->

Pull request #804 opened: Bring Claude screens and terminal workers back from a restart in the state they were in https://github.com/naeemba/dashboard/pull/804

<!-- comment 2026-12-25T23:33:34.578Z -->

Pull request #804 opened: Bring Claude screens and terminal workers back from a restart in the state they were in https://github.com/naeemba/dashboard/pull/804

<!-- comment 2026-12-26T00:30:18.702Z -->

Converged, ready to merge. Review loop on #804: 5 rounds, 13 findings addressed, 0 rejected, no open threads. main was merged in after the loop because GitHub reported a conflict; git merged it cleanly. CI passed on the final commit 65fc04f66. Not checked in the running app: Claude screens, which only tests cover.

<!-- comment 2026-12-26T15:27:06.033Z -->

Pull request #804 merged: Bring Claude screens and terminal workers back from a restart in the state they were in https://github.com/naeemba/dashboard/pull/804

<!-- comment 2026-12-26T15:27:07.775Z -->

Pull request #804 merged: Bring Claude screens and terminal workers back from a restart in the state they were in https://github.com/naeemba/dashboard/pull/804
