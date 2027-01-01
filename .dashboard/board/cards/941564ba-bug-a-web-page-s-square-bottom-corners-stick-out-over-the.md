---
id: 941564ba-a164-444b-8473-c1c804d606ad
title: "[Bug] A web page's square bottom corners stick out over the round corners of the manager's Browser tab"
column: Ship
order: 0
priority: low
milestone: v3
parent: null
branch: bug-a-web-page-s-square-bottom-corners-stic-95d0
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2027-01-01T17:24:39.248Z
updatedAt: 2027-01-01T17:25:59.367Z
---

- What happens: with a web page open in the manager's Browser tab, the panel still has round bottom corners, and the page's square ones stick out over them and break its border. The page should stay inside the border, as it now does in a project's browser view.
- How to see it: open a light page in the manager's Browser tab on a dark theme, and look at the panel's two bottom corners.
- Cause: the page is a native view, which CSS cannot clip. Card a83778c9 (#904) squared the corners with a rule on `.sides > .view.view-browser` only; the manager's panels get their radius from `.page-manager > .view`.
- Where: `.page-manager > .view` in `src/renderer/manager/manager-page.css`. The project's rule is in `src/renderer/app/index.css`, its test is `scripts/browser-panel-corners.test.mjs`, and the reason is in `docs/browser/README.md`.
- Related: card a83778c9, https://github.com/naeemba/dashboard/pull/904
