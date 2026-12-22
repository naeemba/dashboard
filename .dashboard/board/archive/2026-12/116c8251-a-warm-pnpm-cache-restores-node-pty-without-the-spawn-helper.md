---
id: 116c8251-85c4-41ae-9599-f5a761434a54
title: A warm pnpm cache restores node-pty without the spawn-helper exec bit
column: Done
order: 16.885572139303484
priority: high
parent: null
branch: a-warm-pnpm-cache-restores-node-pty-without
pullRequest: 635
createdAt: 2026-12-15T09:34:44.717Z
updatedAt: 2026-12-15T10:04:28.361Z
finishedAt: 2026-12-15T10:04:28.361Z
---

Installing v2.75.0 on this machine failed in `scripts/release.sh`: `src/main/panes/spawn-helper.test.ts` found both `node_modules/node-pty/prebuilds/darwin-*/spawn-helper` at 0644, though `patches/node-pty@1.1.0.patch` (#632) sets them 0755. CI passed, because its store is fresh.

Cause: pnpm's side-effects cache held a node-pty build from before #632 and restored it, mode bits included. `pnpm install --force` still gave 0644; only `--config.side-effects-cache=false` gave 0755. On a mac checkout the same stale cache means no pane starts a shell ("posix_spawnp failed").

Fix: `sideEffectsCache: false` in `pnpm-workspace.yaml`, with its reason in workflow-decision-3, where the other pnpm settings are explained. Check that pnpm 10.33 reads the key there. Then, with the stale cache still present: `rm -rf node_modules/node-pty && pnpm install --frozen-lockfile` must give 0755. Consider whether `scripts/node-pty-built.mjs` should also chmod the prebuilds as a belt; #632 removed its chmod.

<!-- comment 2026-12-15T09:50:25.278Z -->

Pull request #635 opened: Turn off pnpm's side-effects cache so a stale node-pty build is not restored https://github.com/naeemba/dashboard/pull/635

<!-- comment 2026-12-15T10:00:07.685Z -->

Review loop: 1 round, converged (floor-addressed), ready to merge. Fixed one low docs finding in 1d8f19d4: decisions.md, panes/README.md and workflow/history.md now name the observed cause (a cached build under the current patch hash that lacked the exec bit), not a pre-patch build. Nothing open. CI green on the head commit.

<!-- comment 2026-12-15T10:04:28.332Z -->

Pull request #635 merged: Turn off pnpm's side-effects cache so a stale node-pty build is not restored https://github.com/naeemba/dashboard/pull/635
