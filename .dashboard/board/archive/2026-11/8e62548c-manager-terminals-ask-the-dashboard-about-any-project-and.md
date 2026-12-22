---
id: 8e62548c-822c-463d-bc02-3b3b13f57de7
title: "Manager terminals: ask the dashboard about any project and dispatch work into it"
column: Done
order: 16.17412935323383
priority: high
parent: null
updatedAt: 2026-11-04T09:23:50.426Z
finishedAt: 2026-11-04T09:23:50.426Z
---

The manager tab gets the same terminals layout as a project (main Claude session plus worker panes), and that session can find any project by name or alias, open and close projects, and dispatch panes into them, getting results back as worker reports. Projects are described in ~/.dashboard/projects.yaml. Subtasks, in order: (1) projects.yaml + reader + dashboard project find/list, (2) one dashboard command with project/pane/board subcommands, board and session kept as aliases, (3) terminals in the manager, (4) cross-project pane claim --project and list --all, (5) project open/close, (6) first projects.yaml generated from open and recent projects. Decided: YAML not markdown; close refuses when any pane is busy and otherwise closes with no dialog; results come back as worker reports (SendMessage), no fetch-result command until reports prove not enough.

<!-- comment 2026-11-04T09:23:50.365Z -->

All six subtasks are Done (PRs #154-#159); the parent closes with them.
