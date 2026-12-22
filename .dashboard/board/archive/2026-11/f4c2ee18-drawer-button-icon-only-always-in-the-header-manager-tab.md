---
id: f4c2ee18-66a4-4987-8c93-feea255c1d7e
title: "Drawer button: icon only, always in the header, manager tab lists .dashboard and .claude docs"
column: Done
order: 16.124378109452735
priority: high
parent: null
branch: work-board-card-f4c2ee18-66a4-4987-8c93-fee
pullRequest: 163
createdAt: 2026-11-01T18:51:24.629Z
updatedAt: 2026-11-01T19:17:54.923Z
finishedAt: 2026-11-01T19:17:54.923Z
---

Follow-up to PR #162, from using it.

1. The header button shows only the docs icon, no 'Docs & sessions' text. It keeps a tooltip and an accessible name.
2. The button is always visible, on the manager tab too. Today it hides on the manager tab and shows on project tabs, so switching tabs makes the header jump.
3. On the manager tab the drawer's docs tree lists the markdown files under ~/.dashboard and ~/.claude (the manager's folder and Claude's config), as a tree like the project docs. Sessions on the manager tab list the manager's own sessions if the index has them, else that list is empty with a line saying so.
4. docs:read today refuses files outside a project's docs/; for the manager it accepts .md files under those two roots only, nothing else.
