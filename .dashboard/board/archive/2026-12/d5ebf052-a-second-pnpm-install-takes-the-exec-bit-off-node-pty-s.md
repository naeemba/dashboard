---
id: d5ebf052-be2e-4c58-a798-15554724aadd
title: A second pnpm install takes the exec bit off node-pty's prebuilt spawn-helper
column: Done
order: 16.890547263681594
priority: high
parent: null
branch: a-second-pnpm-install-takes-the-exec-bit-of
pullRequest: 639
createdAt: 2026-12-15T11:58:00.593Z
updatedAt: 2026-12-15T17:50:17.192Z
finishedAt: 2026-12-15T17:50:17.192Z
---

#635's diagnosis was wrong. The side-effects cache was not the cause. Installing v2.75.1 here failed `src/main/panes/spawn-helper.test.ts` again, with #635 merged and `npm_config_side_effects_cache=false` set.

Reproduced on Linux, pnpm 10.33.3, nodeLinker hoisted:
- `rm -rf node_modules/node-pty && pnpm install --frozen-lockfile` gives `prebuilds/darwin-*/spawn-helper` 0755.
- A second `pnpm install --frozen-lockfile` on top gives 0644, with the file's mtime unchanged: pnpm resets the mode, it does not rewrite the file. node-pty's own install scripts (prebuild.js, post-install.js) do not touch prebuilds.
- On a mac this means no pane starts a shell ("posix_spawnp failed") after any second install in that checkout. `scripts/release.sh` runs `pnpm install` on an existing node_modules, so both 2.75.0 and 2.75.1 needed node-pty removed by hand before `--resume`.

Fix: set the bit after every install. `scripts/node-pty-built.mjs` runs only as prestart/prepackage/premake, not after install. A root `postinstall` (or the same script wired there) could chmod the prebuilt mac helpers to 0755. Then decide whether #635's `sideEffectsCache: false` still earns its cost: it makes node-pty rebuild on every install, about 2 s. Correct workflow-decision-3 and the panes docs, which credit the cache. Prove it with two installs in a row, the second on top of the first, both ending at 0755.

<!-- comment 2026-12-15T12:04:27.302Z -->

Pull request #639 opened: Set node-pty's spawn-helper exec bit after every install https://github.com/naeemba/dashboard/pull/639

<!-- comment 2026-12-15T12:34:55.025Z -->

Review loop converged, ready to merge. 1 round, 2 findings fixed: fabf7001 adds a check that resets spawn-helper to 0644, runs the postinstall and expects 0755, so CI catches a broken postinstall, and corrects the spawn-helper test comment; 2a6b5b14 says in workflow-decision docs when the postinstall can be dropped. Nothing open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-15T17:49:32.893Z -->

Pull request #639 merged: Set node-pty's spawn-helper exec bit after every install https://github.com/naeemba/dashboard/pull/639

<!-- comment 2026-12-15T17:50:17.152Z -->

Pull request #639 merged: Set node-pty's spawn-helper exec bit after every install https://github.com/naeemba/dashboard/pull/639
