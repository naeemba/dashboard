---
id: a0250c65-60b0-44d4-bf24-f5067e6d1fcc
title: "Shell guards: the last three raw-line readers (redirect into the installed app, cgroup write, pwsh $'-c')"
column: Done
order: 485
priority: medium
parent: null
branch: shell-guards-the-last-three-raw-line-reader
pullRequest: 572
createdAt: 2026-12-06T14:56:49.174Z
updatedAt: 2026-12-06T15:56:36.182Z
finishedAt: 2026-12-06T15:56:36.182Z
---

Left open by #570 (card ba57c614), which moved the other readers onto the words bash hands each command. Three still match the raw line:
- Running-app guard's redirect check: echo x > ~/.local/opt/dash''board/x writes into the installed app and gets through.
- Heavy-run guard's cgroup write check reads the raw line, so a quoted spelling of the cgroup path gets past it.
- Windows pwsh $'-c' '…' hides its body from every guard.
Fix: read from invocation(…).words / wordsOf like #570 did. Details on card ba57c614.

<!-- comment 2026-12-06T15:11:20.985Z -->

Overlap: #571 (card f16e30f0) changes running-app-guard.ts, heavy-runs.ts and hook-answer.ts too, but in other functions (resolveWord/HOME_WORD, topFolder, CHANGES_EACH, WINDOWS_FILE_VERBS, import lines). This card changes WRITES_INTO, CGROUP_WRITE/leavesScope and shellBody. Going on; only the import lines may need a merge.

<!-- comment 2026-12-06T15:16:35.840Z -->

Pull request #572 opened: Shell guards: read redirects into the app or a cgroup.procs, and a Windows shell's -c, from the words bash hands them https://github.com/naeemba/dashboard/pull/572

<!-- comment 2026-12-06T15:48:46.012Z -->

Review loop converged in 4 rounds, 5 findings fixed, 0 rejected (commits 9475f4bb, d2757599, da93efeb): pwsh read by its own flag, every -Command spelling and dash read, raw cgroup check dropped. Ready to merge once CI passes. Still open, from security reviews: PowerShell mixed dashes, U+0085 padding, -EncodedCommand; cmd /d /c, /cdir, /r; eval and >& redirects into cgroup.procs. Suggested follow-up card: fail closed on any Windows shell flag the guard cannot classify.

<!-- comment 2026-12-06T15:55:31.990Z -->

Merged main into the branch (only import-line conflicts with #571) as d9556b59. CI passed on that commit, and the pull request is ready to merge. The open items in the previous comment still stand.

<!-- comment 2026-12-06T15:56:36.110Z -->

Pull request #572 merged: Shell guards: read redirects into the app or a cgroup.procs, and a Windows shell's -c, from the words bash hands them https://github.com/naeemba/dashboard/pull/572
