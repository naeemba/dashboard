---
id: 05908d66-76bb-4ecc-9384-74dd3e21d068
title: A pane that needs Benyamin plays a sound and shows a small notice at the top right
column: Done
order: 594
priority: medium
parent: null
branch: a-pane-that-needs-benyamin-plays-a-sound-an
pullRequest: 697
assignee: benyamin chehrazi
agent: terminal 5
createdAt: 2026-12-21T13:42:36.377Z
updatedAt: 2026-12-21T22:33:08.923Z
finishedAt: 2026-12-21T22:33:03.060Z
---

Benyamin asked (2026-12-21): when any tab or pane needs him (a worker blocked on a question or a permission, main asking him something, a worker done), the app plays a short sound and shows a small notice at the top right of the window, naming the pane and what it needs. Clicking it (or a key, keyboard first) goes to that pane.

Start from what exists: a desktop notification is raised when the app is not in front (docs/errors/README.md, docs/chat/README.md), and panes get a coloured frame for done. Reuse the same 'needs you' signal rather than a second copy of the condition. Decide: a setting to turn the sound off, and no repeat for the same state. Update the help dialog and settings rows as the hard rules say.

<!-- comment 2026-12-21T14:44:18.427Z -->

Benyamin added (2026-12-21): the project tabs in the title bar (dashboard, smokey-shop, charge-keeper…) show which projects need him: a mark on the tab (a red dot or count) while any pane or main in that project waits on him (a question, a permission, a report to read), cleared once he opens it or answers. Same 'needs you' signal as the sound and the top-right notice, and the same colours as the Sessions dots (card fa9391ac).

<!-- comment 2026-12-21T17:28:20.820Z -->

Pull request #697 opened: Panes: a pane that needs you chimes and is named at the top right; tabs mark done green https://github.com/naeemba/dashboard/pull/697

<!-- comment 2026-12-21T22:33:02.973Z -->

Pull request #697 merged: Panes: a pane that needs you chimes and is named at the top right; tabs mark done green https://github.com/naeemba/dashboard/pull/697

<!-- comment 2026-12-21T22:33:08.689Z -->

Pull request #697 merged: Panes: a pane that needs you chimes and is named at the top right; tabs mark done green https://github.com/naeemba/dashboard/pull/697
