---
id: 9239a943-2ddb-4c27-87bd-fea0164891b6
title: The manager page gets a browser of its own
column: Done
order: 16.592039800995025
priority: high
parent: null
branch: the-manager-page-gets-a-browser-of-its-own
pullRequest: 391
createdAt: 2026-11-26T10:27:36.542Z
updatedAt: 2026-11-26T11:45:29.781Z
finishedAt: 2026-11-26T11:45:29.781Z
---

Reported by the user 2026-11-26: the manager page (the first tab, its own main session in ~/.dashboard) has no browser of its own; its session's browser commands land in new-crm's browser (another project's tabs and sign-ins). Find how a browser command picks its project when the asker is the manager's session or pane (browserActions in src/main/main.ts:217, projectPath/slotOf; MANAGER_SLOT in src/shared/manager/manager.ts; the session/pane id the command carries) and why it resolves to new-crm. Fix: the manager gets its own browser, with its own partition and sign-ins, shown on the manager page the way a project's is (Ctrl+Shift+B), and the manager's agents' browser commands use it. Keyboard-first and help-dialog rules apply (CLAUDE.md). Hand check in the app after a rebuild; say so in the report.

<!-- comment 2026-11-26T10:57:21.161Z -->

Pull request #391 opened: The manager page gets a browser of its own https://github.com/naeemba/dashboard/pull/391

<!-- comment 2026-11-26T11:43:26.597Z -->

Review loop on #391: converged, ready to merge. 3 rounds, 3 findings fixed, none rejected or open. e945251e: the manager's browser tabs now close on a host change (the manager page is never discarded); two stale comments fixed. 9fbcc34d: browser README open questions record that the manager's browser stays this machine's while joined to a host. No change to what the card asked for or to its design. CI passed on 9fbcc34d. Still open: the hand check in the app after a rebuild, which the card asks for and nobody has done.

<!-- comment 2026-11-26T11:45:29.752Z -->

Pull request #391 merged: The manager page gets a browser of its own https://github.com/naeemba/dashboard/pull/391
