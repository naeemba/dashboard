---
id: 675ae921-2625-47e4-a9c5-26ef15766662
title: Name the nine bare Windows skips
column: Done
order: 316
priority: medium
parent: null
branch: name-the-nine-bare-windows-skips
pullRequest: 388
createdAt: 2026-11-26T09:55:56.820Z
updatedAt: 2026-11-26T10:41:25.357Z
finishedAt: 2026-11-26T10:41:25.357Z
---

GitHub issue #375 (gh issue view 375); the PR body says Closes #375. Nine bare it.skipIf(process.platform === 'win32') calls carry their reason only in a comment, against workflow-rule-6: create-task-program.test.ts:212,222, board-sync-git.test.ts:200,208, session-socket.test.ts:63,93,141, claude-process.test.ts:14,28. Replace them with named skips shared from src/main/testing/windows-skips.ts, like posixPathsOnly. Line numbers may have moved since the issue was filed.

<!-- comment 2026-11-26T10:07:27.592Z -->

Pull request #388 opened: Name the bare Windows skips after their reason https://github.com/naeemba/dashboard/pull/388

<!-- comment 2026-11-26T10:38:51.803Z -->

Converged, ready to merge. pr-loop: 1 round, floor-addressed. Fixed a nit in the posixCommandsOnly comment wording (21d922a1). Rejected as out of scope: the five suite-level describe.skipIf skips, which are follow-up work in #389. All nine bare it.skipIf calls are replaced by named skips from windows-skips.ts. No conflict with main. CI passed on 21d922a1.

<!-- comment 2026-11-26T10:41:25.320Z -->

Pull request #388 merged: Name the bare Windows skips after their reason https://github.com/naeemba/dashboard/pull/388
