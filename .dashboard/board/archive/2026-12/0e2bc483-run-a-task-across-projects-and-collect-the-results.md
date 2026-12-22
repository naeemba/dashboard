---
id: 0e2bc483-3151-40b0-95ec-fd45709c8d84
title: Run a task across projects and collect the results
column: Done
order: 16.98507462686567
priority: medium
parent: 0f01a439-eab1-43d2-90a0-39c4161fed10
branch: run-a-task-across-projects
finishedAt: 2026-12-20T12:55:19.979Z
---

Shipped. The manager page has a strip of three named sections along the top — general, board, command — walked by Alt+H and Alt+L from any of them. Behind the third: type one shell command, mark which open projects it runs in with Space, press Enter, and read one row per project saying how it exited and what it last printed. Enter on a finished row opens its last five lines; Escape stops a run.

Main spawns one process per project through the user's shell with -lic, the same PATH reasoning the editor and agent panes already use. It is not a pty and borrows no pane, so a command asked of five projects never touches what is in your shells.

An action's scope gained one non-mode value, manager-page, meaning any section of the manager. The strip keys have to be heard on all three sections and `board` is a mode every project also has, so `hears` now takes whether the page is the manager. `scopesOverlap` is exported for the settings screen's clash warning, so the key matcher and the warning cannot drift. The help dialog takes the same flag, or it would list the strip keys on a project's own board where they are never heard.

Known cost: renderer.ts is at 570 code lines against the 600 ceiling. The next feature touching it needs the file split first — its own card.

Not doing, deliberately: named tasks saved in settings.json (you type the command, it lasts the session), results surviving a restart, and any history of runs.

https://github.com/naeemba/dashboard/pull/28
