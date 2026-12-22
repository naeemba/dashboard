---
id: d700cdd5-802a-453e-8eeb-45c448e36695
title: "pr land and pr wait: a pull request no workflow runs on is merged, not refused"
column: Done
order: 16.696517412935325
priority: high
parent: null
branch: pr-land-and-pr-wait-a-pull-request-no-workf
pullRequest: 488
createdAt: 2026-11-29T20:47:23.029Z
updatedAt: 2026-11-30T09:42:25.371Z
finishedAt: 2026-11-30T09:42:25.371Z
---

Found in the 2.62.0 retro (2026-11-30). new-crm #1351 (docs only) failed pr land with 'no checks reported on <sha> a minute on, in a repository whose pull requests run CI; 1351 is not merged' and was merged by hand with gh pr merge; #1352 (docs only) is still open because auto mode refused the raw gh pr merge and pr land gave up the same way. Ask: when no workflow's on.pull_request paths/paths-ignore (and branches) filters match the PR's changed files, pr land merges it pinned to its head commit and pr wait answers it passes with that reason; when a workflow should run and none reported, the refusal stays. Also: pr wait must not count a head whose only runs are skipped as passing (new-crm #1328: the draft-push runs were all skipped and an older wait script called that green) - skipped-only is 'no run yet'. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T21:13:08.645Z -->

Pull request #488 opened: pr land and pr wait: a pull request no workflow runs on is merged, and skipped-only checks are no run https://github.com/naeemba/dashboard/pull/488

<!-- comment 2026-11-30T08:33:58.273Z -->

Review loop on #488 stopped short (agent-error): the round 2 fix hit the weekly usage limit (resets Dec 4). Round 1 addressed 7 threads in commit 425cd5d3. The round 2 re-review left 5 threads open, 3 above the floor, none addressed. Final check not run, CI not waited on. Not ready to merge: the open threads need a fix pass first. Step 1 printed 'was ready'; the PR is marked ready again.

<!-- comment 2026-11-30T09:40:34.051Z -->

Converged, ready to merge. A fresh review loop ran 3 rounds on #488: 8 threads fixed in 1af513b2 and 85542d8b, 0 rejected, 0 left open. CI passed on head 85542d8b. Card rule restored and pinned by a test: a head whose checks all skipped is 'no run yet', never a pass. After the minute it passes only if no workflow's filters take the changed files; otherwise it is refused, naming the workflow. 425cd5d3 had reversed this (a ready PR passed with skipped-only checks); 1cf59de2 and the loop's commits put it back.

<!-- comment 2026-11-30T09:42:25.313Z -->

Pull request #488 merged: pr land and pr wait: a pull request no workflow runs on is merged, and skipped-only checks are no run https://github.com/naeemba/dashboard/pull/488
