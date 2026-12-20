---
id: 4eef2dcc-5629-4c1e-ba2b-88c26674ee41
title: Board guard refuses removing its own worktree and editing another worktree
column: Done
order: 259
priority: medium
parent: null
branch: board-guard-refuses-removing-its-own-worktr
pullRequest: 320
createdAt: 2026-11-17T12:20:57.058Z
updatedAt: 2026-11-17T13:13:28.078Z
finishedAt: 2026-11-17T13:13:28.078Z
---

The guard can refuse git worktree remove of the folder the session runs in, and Edit/Write into another worktree of the same repository. Then delete the matching md rules. Found by the md audit, 2026-11-17.

<!-- comment 2026-11-17T12:33:00.745Z -->

Pull request #320 opened: Board guard refuses removing its own worktree and editing another worktree https://github.com/naeemba/dashboard/pull/320

<!-- comment 2026-11-17T13:11:22.877Z -->

Review loop converged in 4 rounds (11 findings fixed, 0 rejected, commits 6994d187 d19fe0ac 05560b99). Merged main (#319) in at 0519f731: one shared command split in hook-answer.ts, guardAnswer takes the package-manager and worktree guards, the worktree decision renumbered to workflow-decision-10. Checks pass, CI 5/5 green on 0519f731. Converged, ready to merge.

<!-- comment 2026-11-17T13:13:28.051Z -->

Pull request #320 merged: Board guard refuses removing its own worktree and editing another worktree https://github.com/naeemba/dashboard/pull/320
