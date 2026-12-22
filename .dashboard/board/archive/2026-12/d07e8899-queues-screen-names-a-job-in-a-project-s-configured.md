---
id: d07e8899-ca61-440d-8b4e-e37ed1e8b304
title: Queues screen names a job in a project's configured worktrees folder by its project
column: Done
order: 723
priority: low
parent: null
branch: queues-screen-names-a-job-in-a-project-s-co
pullRequest: 715
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-21T22:20:47.083Z
updatedAt: 2026-12-22T13:10:27.561Z
finishedAt: 2026-12-22T13:09:50.685Z
---

Follow-up to PR #696 (projects.yaml `worktrees`). `placeOf` in src/renderer/manager/queues.ts matches a job's worktree by text against `<project>.worktrees/` and `<project>/.claude/worktrees/`. A job in a worktree under a project's `worktrees` setting shows as `smokey-shop/.worktrees/fix-login` instead of `smokey-shop · fix-login`, and with an absolute folder as `fix-login` alone, the label another repository gets. Pass the project's `worktreeRoots` along with the job list from main and have `placeOf` match those.

<!-- comment 2026-12-22T12:46:49.345Z -->

Pull request #715 opened: Name a job in a project's worktrees setting folder by its project https://github.com/naeemba/dashboard/pull/715

<!-- comment 2026-12-22T12:47:27.267Z -->

Pull request #715 opened: Name a job in a project's worktrees setting folder by its project https://github.com/naeemba/dashboard/pull/715

<!-- comment 2026-12-22T13:02:35.003Z -->

Review loop converged in 1 round, ready to merge. Fixed: job-queue test pinning listed()'s per-project worktree roots and cache (ec6cf92e4), comment wording in jobs.ts (a20b61815), isUnder moved from usage.ts to src/shared/app/ (37ee24c73). Nothing open; CI green on the head commit.

<!-- comment 2026-12-22T13:09:50.509Z -->

Pull request #715 merged: Name a job in a project's worktrees setting folder by its project https://github.com/naeemba/dashboard/pull/715

<!-- comment 2026-12-22T13:10:27.472Z -->

Pull request #715 merged: Name a job in a project's worktrees setting folder by its project https://github.com/naeemba/dashboard/pull/715
