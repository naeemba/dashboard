---
id: 956f502a-609d-4ed4-bae5-5d3d8bb73917
title: "Manager terminals 6: first projects.yaml from the open and recent projects"
column: Done
order: 16.104477611940297
priority: high
parent: null
branch: work-board-card-956f502a-609d-4ed4-bae5-5d3
pullRequest: 157
updatedAt: 2026-11-01T14:04:51.295Z
finishedAt: 2026-11-01T14:04:51.295Z
---

Part of the parent card 'Manager terminals: ask the dashboard about any project and dispatch work into it'. Generate a starting ~/.dashboard/projects.yaml from the open and recent projects (name and path filled, aka, site, about and deploy left for the owner). Never overwrites an existing file.

<!-- comment 2026-11-01T13:55:00.322Z -->

PR #157: dashboard project init writes a first ~/.dashboard/projects.yaml (name and path) from the open and recent projects; never overwrites. Panes carry DASHBOARD_USER_DATA.

<!-- comment 2026-11-01T14:04:51.295Z -->

Shipped in PR #157: dashboard project init writes a first projects.yaml from the open and recent projects, and refuses outside a pane.
