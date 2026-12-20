---
id: a74f8604-9071-4460-8efa-83017c745752
title: "Guards: an upper-case .EXE (CMD.EXE, PowerShell.EXE) hides a Windows shell"
column: Done
order: 486
priority: medium
parent: null
branch: guards-an-upper-case-exe-cmd-exe-powershell
pullRequest: 574
createdAt: 2026-12-06T15:28:58.739Z
updatedAt: 2026-12-06T16:13:36.662Z
finishedAt: 2026-12-06T16:13:36.662Z
---

WINDOWS_SHELLS in src/main/workflow/hook-answer.ts matches the shell name in any case but its (?:\.exe)? suffix only in lower case. Windows ignores case, so `C:/Windows/System32/CMD.EXE //c rd /s ~/.claude` runs the rd while nestedCommands returns [] and every guard lets it through. Fix: anyCase the suffix, add a CMD.EXE //c row to the nestedCommands test. Issue: https://github.com/naeemba/dashboard/issues/573 Review: https://github.com/naeemba/dashboard/pull/572#discussion_r4817431420

<!-- comment 2026-12-06T15:58:36.270Z -->

Pull request #574 opened: Shell guards: read a Windows shell's .exe suffix in any case https://github.com/naeemba/dashboard/pull/574

<!-- comment 2026-12-06T16:03:11.619Z -->

Review loop converged in 2 rounds with no commits. One finding was rejected as out of scope: running-app-guard.ts needs the same any-case .exe fix, and that is follow-up work. Marked ready and CI is running. Converged, ready to merge once CI passes.

<!-- comment 2026-12-06T16:04:29.808Z -->

CI passed on the head commit. Converged, ready to merge.

<!-- comment 2026-12-06T16:12:29.491Z -->

Folded the sibling copy into this PR (170d9029). running-app-guard.ts's taskkill now reads .exe in any case through a shared windowsProgram() in hook-answer.ts, which WINDOWS_SHELLS also uses. Added test rows TASKKILL.EXE and CMD.EXE //c; the TASKKILL.EXE row fails on the old pattern. CI passed. Converged, ready to merge.

<!-- comment 2026-12-06T16:13:36.583Z -->

Pull request #574 merged: Shell guards: read a Windows shell's .exe suffix in any case https://github.com/naeemba/dashboard/pull/574
