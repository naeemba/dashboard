---
id: e753fd41-6dd2-4807-8659-17b981be26c3
title: Show a version in the manager tab and on the app, so the installed build can be compared with main
column: Done
order: 51
priority: medium
parent: null
branch: show-a-version-in-the-manager-tab-and-on-th
pullRequest: 58
updatedAt: 2026-09-20T19:49:35.021Z
finishedAt: 2026-09-20T19:49:35.021Z
---

Two versions on screen: one in the manager tab and one on the application itself, so the installed build can be compared against what is on main. Every merged card should bump the version correctly.

<!-- comment 2026-09-20T19:36:58.730Z -->

The card asked for two versions on screen; that was wrong and the scope was cut to one. The foot of the manager page names the build you are running, and you compare it by eye with the version in package.json on main. The bump half moved out of the app: the prompt that starts an agent on a card now asks it to bump the project's version to match the change.
