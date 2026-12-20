---
id: 70b8905f-3a2f-4115-9460-970389f6f9ba
title: Worker prompt carries the card and any in-flight overlap
column: Done
order: 442
priority: medium
parent: null
branch: worker-prompt-carries-the-card-and-any-in-f
pullRequest: 521
createdAt: 2026-12-02T11:22:12.236Z
updatedAt: 2026-12-03T11:53:29.755Z
finishedAt: 2026-12-03T11:53:29.755Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #5+#6: 47 board show in 37 sessions (31 once) read back a card the app started the pane for; 22 in-flight checks (list Doing; list Review; gh pr list) in 16 sessions plus 9 gh pr view --json files and 8 git diff --stat, 39 calls. Want: the prompt carries title, priority, notes and subtasks, and the changed-file overlap with other in-flight cards' branches, computed at dispatch. src/main/ship/ship.ts, work-card skill.

<!-- comment 2026-12-03T11:32:26.030Z -->

Pull request #521 opened: Ship prompt carries the card and what else is in flight https://github.com/naeemba/dashboard/pull/521

<!-- comment 2026-12-03T11:52:05.690Z -->

Review loop converged (floor-addressed), ready to merge. 2 rounds, 4 threads addressed, 0 rejected; commits 623dd0c2 (brief length cap, unfetched branch points at its PR, work-card lists open PRs) and 54dbaa88 (cut brief names each subtask's board show). Final check accepted 54dbaa88. No conflict with main, nothing blocked on a person. CI green on 54dbaa88 after one rerun of the windows job: the first run hit an unhandled EPIPE in src/main/panes/pane-host-older.test.ts, a file this PR does not touch.

<!-- comment 2026-12-03T11:53:29.718Z -->

Pull request #521 merged: Ship prompt carries the card and what else is in flight https://github.com/naeemba/dashboard/pull/521
