---
id: 04453c13-328e-4fa2-bca9-8613c698cc08
title: A project chooses where its worktrees go, for example <repo>/.worktrees
column: Done
order: 596
priority: medium
parent: null
branch: a-project-chooses-where-its-worktrees-go-fo
pullRequest: 696
assignee: benyamin chehrazi
agent: terminal 4
createdAt: 2026-12-21T17:10:14.206Z
updatedAt: 2026-12-21T22:39:05.498Z
finishedAt: 2026-12-21T22:39:00.891Z
---

Benyamin asked, through main-smokey-shop (2026-12-21): board ship and pane start --worktree make worktrees in a sibling folder, <repo>.worktrees/<name>. He wants smokey-shop's inside the repository, at <repo>/.worktrees/<name>.

Wanted:
- A per-project setting (projects.yaml and project set) for where worktrees are made, relative to the repository or absolute; a global default in settings if it's easy. Default stays the sibling folder.
- When the folder is inside the repository, the app adds it to .git/info/exclude (never the tracked .gitignore), so worktrees don't show as untracked in the main checkout and block ship's clean-checkout check.
- Existing worktrees stay where they are; every place that finds a worktree by path (cleanup, restore, release, status) keeps finding old ones.
- Docs and project set usage say how to set it.
After it merges, smokey-shop is set to .worktrees (main does that with project set).

<!-- comment 2026-12-21T17:24:20.488Z -->

Pull request #696 opened: A project chooses where its worktrees go: projects.yaml worktrees https://github.com/naeemba/dashboard/pull/696

<!-- comment 2026-12-21T22:39:00.806Z -->

Pull request #696 merged: A project chooses where its worktrees go: projects.yaml worktrees https://github.com/naeemba/dashboard/pull/696

<!-- comment 2026-12-21T22:39:05.341Z -->

Pull request #696 merged: A project chooses where its worktrees go: projects.yaml worktrees https://github.com/naeemba/dashboard/pull/696
