---
id: 1462694c-4fcc-48bf-bf78-0724f75b05d0
title: "The queues screen reads at a glance: status icons, project and worktree names, grouped by state"
column: Done
order: 455
priority: medium
parent: null
branch: the-queues-screen-reads-at-a-glance-status
pullRequest: 535
createdAt: 2026-12-02T11:14:25.896Z
updatedAt: 2026-12-04T12:00:31.534Z
finishedAt: 2026-12-04T12:00:31.534Z
---

User ask 2026-12-02 with a screenshot: the manager's Queues screen (#513) is 'not understandable and clean'. Each job is one long run-on line: 'j336 done exit 2 after 42s · waited 4m07s · ended at 2:35pm · pane 1:1 · /home/sharp/Workspace/work/pragma/insta-experiences-te540 · cd /home/sharp/... && node --max-old-space-size=12288 node_modules/typescript/bin/tsc --noEmit'.
Redesign:
- Groups with a heading and count: Running, Waiting, Finished (last few). Pane starts the same way (Waiting; the held line above it).
- Each row in aligned columns: a status icon (the same waiting / spinner / tick / cross the Claude screen's job card uses since #514: one source, not a second copy), the project's name and worktree name (not the path; the worktree name shortened, e.g. 'new-crm · treasury-sales-an'), the command with its leading cd to the folder dropped and long chains truncated with an ellipsis, then right-aligned figures: how long it ran or has waited, and when it ended as a relative time ('3 min ago'). Exit code only when it failed, in the failure colour. The pane as its project's pane label, dimmed.
- The selected row shows the full command and folder under it; Enter opens the log as now; D withdraws or cancels as now.
- Empty states one quiet line each.
- Layout and text decisions (grouping, shortening the folder, dropping the cd, relative times) in the existing row module with tests (workflow-rule-2); the view draws. Match the app's theme and spacing; works at the window's narrow widths. Help blurb and docs updated.
Hand check in the app after release.

<!-- comment 2026-12-04T10:57:16.238Z -->

Pull request #535 opened: Queues screen reads at a glance: groups, aligned columns, relative times https://github.com/naeemba/dashboard/pull/535

<!-- comment 2026-12-04T11:58:59.093Z -->

Review loop: 2 rounds, floor-addressed; CI green on 4142e4f1. Ready to merge. Round 1 fixed 8 threads (styles share the feedback section's, a worktree pairs with its project only when it is that project's, every kept finished job counted). Round 2 fixed the cancelled row's title shifting left. Left open as a follow-up (low): queues.ts:52 matches worktree paths as strings in the renderer; the suggestion is to pair them in main's listedJobs with a shared .claude/worktrees constant. Hand check in the app after release is still owed.

<!-- comment 2026-12-04T12:00:31.503Z -->

Pull request #535 merged: Queues screen reads at a glance: groups, two-line rows, relative times https://github.com/naeemba/dashboard/pull/535
