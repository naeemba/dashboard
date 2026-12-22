---
id: dd448065-a9b0-4da4-b35d-84feba5b90cb
title: shellBody reads powershell -Command, pwsh -c and cmd /c bodies for every guard
column: Done
order: 649
priority: low
parent: null
branch: shellbody-reads-powershell-command-pwsh-c-a
pullRequest: 367
createdAt: 2026-11-24T20:08:16.245Z
updatedAt: 2026-11-24T20:51:44.359Z
finishedAt: 2026-11-24T20:51:44.359Z
---

Follow-up from #364: running-app-guard.ts now judges the body of powershell -Command / pwsh -c / cmd /c (//c from Git Bash) on its own; the shared shellBody in hook-answer.ts does not, so test-run-guard misses pwsh -c "pnpm test" and startsClaude in src/main/actions/pane/send.ts misses powershell -Command claude. Move the unwrapping into shellBody so every guard gets it, with a test per caller.

<!-- comment 2026-11-24T20:22:07.668Z -->

This card is GitHub issue #365; the PR says Closes #365. Build on #364's windowsShellBody once #364 is merged.

<!-- comment 2026-11-24T20:39:04.716Z -->

PR #367. Left for later: package-manager-guard.ts and worktree-guard.ts never call shellBody, so sh -c 'npm install' or pwsh -c "git worktree remove …" still gets past them. The deeper fix is partsWithFolders/simpleCommands expanding a body into its inner commands, so every guard gets it without its own recursion.

<!-- comment 2026-11-24T20:39:43.184Z -->

Pull request #367 opened: shellBody reads powershell -Command, pwsh -c and cmd /c bodies for every guard https://github.com/naeemba/dashboard/pull/367

<!-- comment 2026-11-24T20:50:21.463Z -->

Review loop: converged, ready to merge. 1 round; the one finding (nit: stale comments in test-run-guard.ts and send.ts still said only sh -c bodies are read) fixed in 87e56633, final check accepted it. No conflicts. CI passed on 87e56633.

<!-- comment 2026-11-24T20:51:44.299Z -->

Pull request #367 merged: shellBody reads powershell -Command, pwsh -c and cmd /c bodies for every guard https://github.com/naeemba/dashboard/pull/367
