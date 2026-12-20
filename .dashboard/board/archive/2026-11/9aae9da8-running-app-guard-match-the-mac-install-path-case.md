---
id: 9aae9da8-b9fb-4099-96de-640480420244
title: "Running-app guard: match the mac install path case-insensitively"
column: Done
order: 317
priority: low
parent: null
branch: running-app-guard-match-the-mac-install-pat
pullRequest: 390
createdAt: 2026-11-18T11:10:00.874Z
updatedAt: 2026-11-26T11:06:04.560Z
finishedAt: 2026-11-26T11:06:04.560Z
---

APFS is case-insensitive by default, so rm -rf /applications/dashboard.app deletes the installed build, and stopsRunningApp lets it through. INSTALLED in src/main/workflow/running-app-guard.ts has no /i flag (RUNNING_APP does). Fix: match the /Applications/Dashboard.app alternative case-insensitively and add the lowercase command to the refused list in running-app-guard.test.ts. Issue: https://github.com/naeemba/dashboard/issues/326 Review: https://github.com/naeemba/dashboard/pull/325#discussion_r4612938925

<!-- comment 2026-11-26T10:43:44.303Z -->

From main, 2026-11-26: INSTALLED in running-app-guard.ts:56 puts anyCase() on the Windows parts but leaves /Applications/Dashboard.app case-sensitive; tests use only the capitalised path.

<!-- comment 2026-11-26T10:53:04.565Z -->

Pull request #390 opened: Running-app guard: match the mac install path in any case https://github.com/naeemba/dashboard/pull/390

<!-- comment 2026-11-26T11:04:44.202Z -->

Converged, ready to merge. pr-loop: 1 round, floor-addressed. Review found one low: the open check (open /applications/dashboard.app, open -a dashboard) was also case-sensitive; 62bc129a adds /i and a lowercase test case, final check accepted. No conflicts, nothing open. CI passed on 62bc129a.

<!-- comment 2026-11-26T11:06:04.516Z -->

Pull request #390 merged: Running-app guard: match the mac install path in any case https://github.com/naeemba/dashboard/pull/390
