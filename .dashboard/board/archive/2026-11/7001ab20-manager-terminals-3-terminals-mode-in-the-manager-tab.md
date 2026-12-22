---
id: 7001ab20-6a38-4132-9fbe-257c75f9b5f1
title: "Manager terminals 3: terminals mode in the manager tab"
column: Done
order: 16.09452736318408
priority: high
parent: null
branch: work-board-card-7001ab20-6a38-4132-9fbe-257
pullRequest: 155
updatedAt: 2026-11-01T13:39:36.511Z
finishedAt: 2026-11-01T13:39:36.511Z
---

Part of the parent card 'Manager terminals: ask the dashboard about any project and dispatch work into it'. The manager tab gets the same terminals layout as a project: a main Claude session and worker panes, working in ~/.dashboard so the session sees projects.yaml. Keys, help and which-key as for a project's terminals mode.

<!-- comment 2026-11-01T13:12:53.650Z -->

Shipped in PR #155: manager terminals view, main-manager plus workers in ~/.dashboard, session socket reaches the manager slot (MANAGER_SLOT now -2). Manager workers not resumed after restart.

<!-- comment 2026-11-01T13:39:36.511Z -->

Merged in PR #155: manager tab terminals mode (main-manager session plus worker panes in ~/.dashboard), session socket reaches the manager slot. Version 2.34.0 after merging main.
