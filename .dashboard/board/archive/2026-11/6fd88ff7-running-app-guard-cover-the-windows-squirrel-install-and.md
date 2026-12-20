---
id: 6fd88ff7-b1d5-41e2-9390-e2bfd91802cf
title: "Running-app guard: cover the Windows Squirrel install and Windows process killers"
column: Done
order: 296
priority: medium
parent: null
branch: running-app-guard-cover-the-windows-squirre
pullRequest: 364
createdAt: 2026-11-18T10:55:04.232Z
updatedAt: 2026-11-24T20:34:44.176Z
finishedAt: 2026-11-24T20:34:44.176Z
---

running-app-guard.ts matches only .local/opt/dashboard and /Applications/Dashboard.app (INSTALLED line 49, RUNNING_APP line 43) and only pkill/killall/kill. On Windows an agent's rm -rf "$LOCALAPPDATA/Dashboard", taskkill /IM Dashboard.exe /F or Stop-Process -Name Dashboard goes through and kills or deletes the installed app mid-turn (workflow-rule-1). Issue: https://github.com/naeemba/dashboard/issues/326 Review: https://github.com/naeemba/dashboard/pull/325#discussion_r4612730992

<!-- comment 2026-11-24T19:59:27.168Z -->

This card is GitHub issue #326; the PR says Closes #326.

<!-- comment 2026-11-24T20:08:13.395Z -->

Pull request #364 opened: Running-app guard: cover the Windows Squirrel install and Windows process killers https://github.com/naeemba/dashboard/pull/364

<!-- comment 2026-11-24T20:32:20.518Z -->

PR #364: converged, ready to merge. Review loop ran 2 rounds (floor-addressed). Round 1 fixed 3 findings in ab99917f: quoted and -Name: Stop-Process names are read, the Squirrel process is pinned, windowsShellBody is shared. Round 2 fixed one header-comment nit in a22fbf49. The final check accepted it. Nothing open, no conflict, CI passed on a22fbf49.

<!-- comment 2026-11-24T20:34:44.148Z -->

Pull request #364 merged: Running-app guard: cover the Windows Squirrel install and Windows process killers https://github.com/naeemba/dashboard/pull/364
