---
id: 04453c13-328e-4fa2-bca9-8613c698cc08
title: A project chooses where its worktrees go, for example <repo>/.worktrees
column: Doing
order: 0
priority: medium
parent: null
branch: a-project-chooses-where-its-worktrees-go-fo
assignee: benyamin chehrazi
agent: terminal 4
createdAt: 2026-12-21T17:10:14.206Z
updatedAt: 2026-12-21T17:10:21.502Z
---

Benyamin asked, through main-smokey-shop (2026-12-21): board ship and pane start --worktree make worktrees in a sibling folder, <repo>.worktrees/<name>. He wants smokey-shop's inside the repository, at <repo>/.worktrees/<name>.

Wanted:
- A per-project setting (projects.yaml and project set) for where worktrees are made, relative to the repository or absolute; a global default in settings if it's easy. Default stays the sibling folder.
- When the folder is inside the repository, the app adds it to .git/info/exclude (never the tracked .gitignore), so worktrees don't show as untracked in the main checkout and block ship's clean-checkout check.
- Existing worktrees stay where they are; every place that finds a worktree by path (cleanup, restore, release, status) keeps finding old ones.
- Docs and project set usage say how to set it.
After it merges, smokey-shop is set to .worktrees (main does that with project set).
