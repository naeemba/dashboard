---
id: 5b65853c-b54d-47fe-aab0-26528f27b53a
title: Plain terminals start as login shells, so Homebrew tools like lazygit are found
column: Done
order: 16.875621890547265
priority: high
parent: null
branch: plain-terminals-start-as-login-shells-so-ho
pullRequest: 631
createdAt: 2026-12-14T12:01:43.441Z
updatedAt: 2026-12-15T08:40:03.500Z
finishedAt: 2026-12-15T08:40:03.500Z
---

Root cause, reproduced: a New Terminal pane runs `/bin/zsh` with no arguments (args [] in main.ts:317, pane-actions.ts plainShell, restore.ts, worktree-keeper.ts), interactive but not login, with the app's own PATH (environmentForPanes(process.env, ...) in main.ts:200). Launched from the Dock that PATH has no /opt/homebrew/bin, and zsh only reads ~/.zprofile (where `brew shellenv` lives) as a login shell. So `lazygit` prints command not found. Repro: `env -i HOME=$HOME PATH=/usr/bin:/bin:/usr/sbin:/sbin /bin/zsh -ic 'command -v lazygit'` finds nothing; with -lic it finds /opt/homebrew/bin/lazygit.

Fix 1: start plain shells as login shells (`-l`), as macOS Terminal does and as the editor and agent panes already do (asPaneProcess in src/shared/panes/shell.ts uses -lic). One place for the plain shell's arguments, not four copies of []. PowerShell/Windows gets no -l. A decision with a branch gets a module and a test (workflow-rule-2).

Fix 2, same root cause: the main process spawns `gh` with the app's PATH and fails with `spawn gh ENOENT` (in the log: 'pull requests not checked, no card moved', and `pane finish` fails the same way). Those spawns should use loginShellPathOnce() from src/main/app/shell-path.ts, as chat-sessions.ts and worktree-actions.ts already do. Find every gh/git spawn in main that uses process.env's PATH.

Update docs/panes (and whichever feature owns the gh calls) in the same PR.

<!-- comment 2026-12-15T08:40:03.462Z -->

Pull request #631 merged: Plain terminals start as login shells; main runs gh on the login shell's PATH https://github.com/naeemba/dashboard/pull/631
