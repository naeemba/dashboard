---
id: d07e8899-ca61-440d-8b4e-e37ed1e8b304
title: Queues screen names a job in a project's configured worktrees folder by its project
column: Review
order: 4
priority: low
parent: null
branch: queues-screen-names-a-job-in-a-project-s-co
pullRequest: 715
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-21T22:20:47.083Z
updatedAt: 2026-12-22T12:47:27.352Z
---

Follow-up to PR #696 (projects.yaml `worktrees`). `placeOf` in src/renderer/manager/queues.ts matches a job's worktree by text against `<project>.worktrees/` and `<project>/.claude/worktrees/`. A job in a worktree under a project's `worktrees` setting shows as `smokey-shop/.worktrees/fix-login` instead of `smokey-shop · fix-login`, and with an absolute folder as `fix-login` alone, the label another repository gets. Pass the project's `worktreeRoots` along with the job list from main and have `placeOf` match those.

<!-- comment 2026-12-22T12:46:49.345Z -->

Pull request #715 opened: Name a job in a project's worktrees setting folder by its project https://github.com/naeemba/dashboard/pull/715

<!-- comment 2026-12-22T12:47:27.267Z -->

Pull request #715 opened: Name a job in a project's worktrees setting folder by its project https://github.com/naeemba/dashboard/pull/715
