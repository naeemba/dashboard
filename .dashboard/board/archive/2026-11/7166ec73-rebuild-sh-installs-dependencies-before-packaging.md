---
id: 7166ec73-d7b6-4f22-8611-36f00f8f23f6
title: rebuild.sh installs dependencies before packaging
column: Done
order: 268
priority: medium
parent: null
branch: rebuild-sh-installs-dependencies-before-pac
pullRequest: 331
createdAt: 2026-11-18T11:19:20.137Z
updatedAt: 2026-11-18T12:02:20.984Z
finishedAt: 2026-11-18T12:02:20.984Z
---

scripts/rebuild.sh runs pnpm run package with whatever node_modules holds; after #156 added yaml, a rebuild from a checkout installed earlier failed to resolve it. Run pnpm install --frozen-lockfile before pnpm run package, on every OS (#325 added the Windows path). A lockfile out of date stops the rebuild with pnpm's message; the installed build stays untouched. Update the rebuild docs and .claude/commands/rebuild.md if they describe the steps.

<!-- comment 2026-11-18T11:46:29.685Z -->

Pull request #331 opened: rebuild.sh installs dependencies before packaging https://github.com/naeemba/dashboard/pull/331

<!-- comment 2026-11-18T12:01:56.267Z -->

Review loop on #331: converged, ready to merge. 2 rounds, floor-addressed; fixed doc line wrapping in the Windows setup and /rebuild (27a4afa9, 20103165). Rejected as out of scope: scripts/rebuild.sh:53, whose fix belongs in scripts/release.sh (follow-up). CI 5/5 passing on head 20103165. The last nit fix was not re-reviewed.

<!-- comment 2026-11-18T12:02:20.957Z -->

Pull request #331 merged: rebuild.sh installs dependencies before packaging https://github.com/naeemba/dashboard/pull/331
