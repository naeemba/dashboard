---
id: b4f7d4d4-ffcc-48dd-9187-79cfd679d296
title: "Command answers: ship names its pane, pane queue <id> says where it went, pr comment takes --body-file"
column: Done
order: 415
priority: medium
parent: null
branch: command-answers-ship-names-its-pane-pane-qu
pullRequest: 496
createdAt: 2026-11-29T20:48:04.720Z
updatedAt: 2026-11-30T13:20:29.904Z
finishedAt: 2026-11-30T13:20:29.904Z
---

Found in the 2.62.0 retro (2026-11-30). (1) After every board ship main looked its pane up with guessed greps (pane list | grep 'every-button\|8-8\|e2e-8'), once after a sleep 5: ship answers 'shipped <card> on <branch> in pane 0:N' (and the queued-start notice names the pane). (2) Main polled 'sleep 20-40; pane queue | grep q12215' four times after a merge and got exit 1 once the entry had started: pane queue <id> answers 'started in pane 0:N' or 'gone' with exit 0, and the ship/queue answer says you will be told when it starts. (3) pr comment 1347 --body-file /tmp/x.md was refused 3 times ('pr comment takes one pull request and --body <text>'); once the failure hid behind | tail -1 and a chained stack:down ran anyway: accept --body-file / -F as gh does. (4) board_add's MCP description says to ship with the id it returns (main shipped 'PLACEHOLDER' in the same batch). 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T11:50:10.375Z -->

Pull request #496 opened: Command answers: ship names its pane, pane queue <id> says where it went, pr comment takes --body-file https://github.com/naeemba/dashboard/pull/496

<!-- comment 2026-11-30T13:19:30.882Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed (floor low): 4 below-floor threads (QUEUED_NEXT hint leaking to the board's status notice on a drag into Review; swap result as a union; usage line wrapped; docs cite log-entry.test.ts) all fixed in 40081cb8 2bcf49e9 55bf6575 78adabf8, final check accepted all 4. No conflicts with main, nothing open. CI green on the head commit.

<!-- comment 2026-11-30T13:20:29.856Z -->

Pull request #496 merged: Command answers: ship names its pane, pane queue <id> says where it went, pr comment takes --body-file https://github.com/naeemba/dashboard/pull/496
