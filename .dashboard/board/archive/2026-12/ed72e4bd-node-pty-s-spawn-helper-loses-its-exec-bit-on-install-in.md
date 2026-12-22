---
id: ed72e4bd-2162-431b-93bd-93657e16e747
title: node-pty's spawn-helper loses its exec bit on install, in worktrees and maybe in the packaged app
column: Done
order: 16.880597014925375
priority: high
parent: null
branch: node-pty-s-spawn-helper-loses-its-exec-bit
pullRequest: 632
createdAt: 2026-12-14T12:12:52.014Z
updatedAt: 2026-12-15T08:40:04.962Z
finishedAt: 2026-12-15T08:40:04.962Z
---

Two workers today (worktrees for PR #630 and #631) found node_modules/node-pty/prebuilds/darwin-*/spawn-helper (or build/Release/spawn-helper) without the execute bit after the worktree's pnpm install, and 8 pane-host tests failed until chmod +x. PR #629 (merged) added a pnpm patch for node-pty@1.1.0 so the installed app finds spawn-helper under app.asar.unpacked. Find the root cause: does the pnpm patch (patchedDependencies) rewrite the package and drop file modes? Is it the pnpm store, the prebuild tarball, or something node-pty's own install does? Then check the packaged app: does the spawn-helper inside the built .app (app.asar.unpacked) keep its exec bit? If not, plain terminals in the installed app fail with exit 127 again on a fresh build. Reproduce first in a clean worktree, fix at the source (e.g. a postinstall chmod, an electron-builder afterPack step, or a different patch approach), and add a check that fails if the bit is missing. Don't rebuild or replace the installed app (workflow-rule-1): inspect a build output folder instead.

<!-- comment 2026-12-15T08:40:04.909Z -->

Pull request #632 merged: Give node-pty's prebuilt spawn-helper its exec bit in the pnpm patch https://github.com/naeemba/dashboard/pull/632
