---
id: 6d6ae280-8ee5-4de7-a4db-cb057d85b340
title: "Running-app guard: read an upper-case TASKKILL.EXE as taskkill"
column: Cancelled
order: 42
priority: medium
parent: null
createdAt: 2026-12-06T16:01:07.347Z
updatedAt: 2026-12-06T16:13:43.151Z
finishedAt: 2026-12-06T16:13:43.151Z
---

WINDOWS_KILLERS in src/main/workflow/running-app-guard.ts:109 matches taskkill in any case but its (?:\.exe)? suffix only in lower case. Windows ignores case, so TASKKILL.EXE /IM Dashboard.exe /F kills the running app while stopsRunningApp returns false and the guard lets it through. Fix: export the case-blind suffix once from hook-answer.ts (as #574 put in WINDOWS_SHELLS), use it in both, add a TASKKILL.EXE row to the refused list in running-app-guard.test.ts. Issue: https://github.com/naeemba/dashboard/issues/575 Review: https://github.com/naeemba/dashboard/pull/574#discussion_r4817561827

<!-- comment 2026-12-06T16:13:36.414Z -->

Fixed in #574 (commit 170d9029): both guards build their pattern from windowsProgram() in hook-answer.ts, and running-app-guard.test.ts refuses TASKKILL.EXE.
