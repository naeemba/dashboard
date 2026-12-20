---
id: f40752cd-c25c-411d-a946-f35c76e7d00e
title: "Every project change goes through a project action: open, close, focus"
column: Done
order: 196
priority: medium
parent: null
branch: work-board-card-f40752cd-c25c-411d-a946-f35
pullRequest: 240
createdAt: 2026-11-08T13:25:39.432Z
updatedAt: 2026-11-08T15:36:33.588Z
finishedAt: 2026-11-08T15:36:33.588Z
---

Third per-noun move, after the worktree card. project.open: projects:open (main.ts:450), project open (project-requests.ts:64), pane claim --project, all into openProject (main.ts:469). project.close: projects:close (main.ts:494) and project close (project-requests.ts:80), closeRefusal decided once. project.focus (project-requests.ts:71). add/set/remove stay file edits of projects.yaml. Plan: docs/actions/inventory.md (actions-decision-4, actions-rule-1). Lower this noun's rows in src/main/actions/bypasses.test.ts to what is left. No new doors around an action.

<!-- comment 2026-11-08T15:36:33.588Z -->

Shipped in #240: project.open, project.close and project.focus in src/main/actions/project/; every door (picker, close key, project open/close/focus, pane claim --project, notification click) calls them. closeRefusal is decided only in main. Bypass pins lowered. Not done: hand check in the app.
