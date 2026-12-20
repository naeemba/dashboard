---
id: f16e30f0-88b9-4e2b-b8c7-db85c421f569
title: Guards do not expand the Windows home folder ($USERPROFILE, $env:USERPROFILE, %USERPROFILE%)
column: Done
order: 484
priority: medium
parent: null
branch: guards-do-not-expand-the-windows-home-folde
pullRequest: 571
createdAt: 2026-12-06T12:58:17.700Z
updatedAt: 2026-12-06T15:38:36.020Z
finishedAt: 2026-12-06T15:38:36.020Z
---

resolveWord in src/main/workflow/hook-answer.ts only expands ~, $HOME and ${HOME}. Because of that, pwsh -c 'Remove-Item -Recurse $env:USERPROFILE\.claude\rules', cmd //c "rd /s /q %USERPROFILE%\.claude\rules" and rm -rf "$USERPROFILE/.claude/rules" all get past the shared-tooling guard. On a Windows host, a worker using the usual PowerShell or cmd spelling deletes the shared rules folder and nothing refuses it. Fix: expand those spellings to os.homedir() in resolveWord. Issue: https://github.com/naeemba/dashboard/issues/563 Review: https://github.com/naeemba/dashboard/pull/562#discussion_r4816852127

<!-- comment 2026-12-06T14:58:57.981Z -->

Overlap with ba57c614 (#570): both change src/main/workflow/hook-answer.ts and its test, docs/workflow/decisions.md and history.md. Different functions: this card changes resolveWord and CHANGES_EACH, #570 changes foundWrites/nestedCommands. Expect a history.md tail conflict only. Scope note: the card's pwsh Remove-Item and cmd rd examples also needed those verbs read, so Remove-Item, rd, del and erase (any case) joined CHANGES_EACH.

<!-- comment 2026-12-06T15:02:36.178Z -->

Pull request #571 opened: Shell guards: read the Windows home folder and PowerShell/cmd removals and moves https://github.com/naeemba/dashboard/pull/571

<!-- comment 2026-12-06T15:33:43.858Z -->

Review loop ran 4 rounds and ended floor-addressed, ready to merge once CI passes. It fixed 9 findings and rejected none: Windows copies, writers and ${env:USERPROFILE} are now read, as are colon-bound -Path:/-Destination: values, every Windows copy operand after the first, and New-Item/md/mkdir -Name under -Path. Commits 263f7fe3, e7fec18b, fb2e3c28, 826233a3. Two narrow gaps remain, beyond what the card asked for: an en dash or em dash before a PowerShell parameter name, and New-Item -Path supplied through a pipe.

<!-- comment 2026-12-06T15:36:56.724Z -->

Converged, ready to merge: CI passed on 826233a3.

<!-- comment 2026-12-06T15:37:40.218Z -->

Not carded on purpose: an en/em dash before a PowerShell flag (Copy-Item x –Destination:…) and a New-Item -Name whose folder comes through a pipe still get past the guard. Both need a deliberately unusual spelling; the guards catch everyday mistakes, not an adversary. Card it if a worker is ever seen using one.

<!-- comment 2026-12-06T15:38:35.992Z -->

Pull request #571 merged: Shell guards: read the Windows home folder and PowerShell/cmd removals and moves https://github.com/naeemba/dashboard/pull/571
