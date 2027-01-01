---
id: 941564ba-a164-444b-8473-c1c804d606ad
title: "[Bug] A web page's square bottom corners stick out over the round corners of the manager's Browser tab"
column: Done
order: 885
priority: low
milestone: v3
parent: null
branch: bug-a-web-page-s-square-bottom-corners-stic-95d0
pullRequest: 906
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2027-01-01T17:24:39.248Z
updatedAt: 2027-01-01T17:51:47.260Z
finishedAt: 2027-01-01T17:51:47.260Z
---

- What happens: with a web page open in the manager's Browser tab, the panel still has round bottom corners, and the page's square ones stick out over them and break its border. The page should stay inside the border, as it now does in a project's browser view.
- How to see it: open a light page in the manager's Browser tab on a dark theme, and look at the panel's two bottom corners.
- Cause: the page is a native view, which CSS cannot clip. Card a83778c9 (#904) squared the corners with a rule on `.sides > .view.view-browser` only; the manager's panels get their radius from `.page-manager > .view`.
- Where: `.page-manager > .view` in `src/renderer/manager/manager-page.css`. The project's rule is in `src/renderer/app/index.css`, its test is `scripts/browser-panel-corners.test.mjs`, and the reason is in `docs/browser/README.md`.
- Related: card a83778c9, https://github.com/naeemba/dashboard/pull/904

<!-- comment 2027-01-01T17:26:23.961Z -->

Spec check by reading the code, app not run; no files changed. No problems that block building. The card's claims hold: the manager's browser view is a '.view.view-browser' directly under '.page-manager' (manager-page.ts), its radius comes from '.page-manager > .view' (manager-page.css), and the #904 rule in index.css matches only under '.sides'. For the builder: square only '.page-manager > .view.view-browser', not '.page-manager > .view', which would square the bottom corners of every manager tab. That selector already outweighs the general rule. The existing test reads only index.css, so it needs a case for manager-page.css. docs/browser/README.md says 'this view's panel has square bottom corners'; check it still reads right for both panels.

<!-- comment 2027-01-01T17:26:28.546Z -->

Ship passed: The spec is clear, checkable and matches the code: the manager's browser panel takes its round corners from .page-manager > .view, which the #904 rule does not reach. Square the bottom corners for the manager's browser view only.

<!-- comment 2027-01-01T17:36:51.967Z -->

Fixed in 3fea2d91d, https://github.com/naeemba/dashboard/pull/906. New rule .page-manager > .view.view-browser in src/renderer/manager/manager-page.css squares the bottom corners of the manager's Browser tab only. The manager case added to scripts/browser-panel-corners.test.mjs failed before and passes now; docs/browser/README.md names both places. pnpm check: all four pass (9716 tests). Demo screenshots before/after are in the PR: the border is broken at both bottom corners before, whole after. Not seen: a real light page open over the panel, and Catppuccin Mocha.

<!-- comment 2027-01-01T17:36:56.299Z -->

Doing passed: The manager's Browser tab now has square bottom corners, so a web page stays inside its border; https://github.com/naeemba/dashboard/pull/906 is open and pnpm check passes. Not yet looked at with a real page open over the panel.

<!-- comment 2027-01-01T17:37:04.573Z -->

Pull request #906 opened: [Fix] Keep the manager's Browser tab border whole under a web page https://github.com/naeemba/dashboard/pull/906

<!-- comment 2027-01-01T17:51:17.808Z -->

Review loop on #906: ready to merge. No Must fix. One Suggestion, fixed in 7fea85c6e: docs/browser/history.md now has a line for the square corners, covering #904 too. Turned down: merging the project's and the manager's corner rules into one selector, since each sits under the rule it overrides. The manager test fails without the new rule and passes with it. CI passes on 7fea85c6e, no conflict with main. Still not seen: a real light page open over the manager's panel, and Catppuccin Mocha; worth a look after the next rebuild.

<!-- comment 2027-01-01T17:51:21.900Z -->

Review passed: #906 is ready to merge: the review found nothing that must be fixed, its one suggestion (a docs history line) is in, and CI passes. Nobody has yet looked at the corners with a real page open over the panel.

<!-- comment 2027-01-01T17:51:36.271Z -->

Pull request #906 merged: [Fix] Keep the manager's Browser tab border whole under a web page https://github.com/naeemba/dashboard/pull/906
