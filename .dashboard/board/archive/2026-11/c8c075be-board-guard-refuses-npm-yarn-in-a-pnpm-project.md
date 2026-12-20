---
id: c8c075be-81eb-46f9-b0ee-ffda849b4dea
title: Board guard refuses npm/yarn in a pnpm project
column: Done
order: 258
priority: medium
parent: null
branch: board-guard-refuses-npm-yarn-in-a-pnpm-proj
pullRequest: 319
createdAt: 2026-11-17T12:20:46.956Z
updatedAt: 2026-11-17T13:03:29.553Z
finishedAt: 2026-11-17T13:03:29.553Z
---

The rule "use pnpm, never npm/yarn" is in 3 md files. The PreToolUse guard can refuse a Bash npm/yarn install/run when the project has pnpm-lock.yaml, with the reason. Then delete the md rule from each file. Found by the md audit, 2026-11-17.

<!-- comment 2026-11-17T12:31:26.212Z -->

PR #319: package-manager guard in board guard; rule deleted from /work-card (work-card-skill.ts). Only that one md file in this repo stated the rule. The dotfiles agents dependency-updater.md and dependency-update-fleet.md detect the manager by lockfile as a procedure step, not a rule, and live outside this worktree, so they were left as they are.

<!-- comment 2026-11-17T12:31:29.571Z -->

Pull request #319 opened: board guard refuses another package manager than the lockfile names https://github.com/naeemba/dashboard/pull/319

<!-- comment 2026-11-17T12:55:01.363Z -->

PR #319 not ready to merge: it now conflicts with main in src/main/workflow/running-app-guard.ts (main's pane-send changes, 800e0a7d/b2ff2328, landed during the loop), so GitHub runs no CI on the head (3bd9ab74). Done: the card file now matches main's copy (467a0e5a). Global installs (-g/--global/--location=global) now go through, with tests for globals, dlx/exec one-off runs, a folder with no lockfile and the nearest lockfile in a monorepo (a1f824a5). The review loop ran 2 rounds and ended floor-addressed with 4 findings, all fixed (7b85cf8a: only installs are refused, not script runs, and only inside a git repo; 72a4047d: npm's install aliases), nothing left open. Windows CI failed on the test fakes' path separator; fixed in 5d46cd3d, unverified by CI so far. Next: resolve the conflict (/pr-conflicts 319), then CI.

<!-- comment 2026-11-17T13:02:27.657Z -->

Converged, ready to merge. The conflict with main is resolved by merging main in (feee9dce, no rebase). Main's pane-send change is kept: its shellBody helper moved into hook-answer.ts beside the other shell helpers, and pane/send.ts now imports from there. The card file is main's copy. pnpm test (3451 passed), typecheck and lint pass. CI is green on head feee9dce (checks, windows, CodeQL), and the PR is mergeable.

<!-- comment 2026-11-17T13:03:29.504Z -->

Pull request #319 merged: board guard refuses another package manager than the lockfile names https://github.com/naeemba/dashboard/pull/319
