---
id: 038d0b34-1d74-42a0-8755-16a5d32fbad3
title: A worker updates README.md before it opens a pull request that changes what a person runs or sees
column: Done
order: 16.845771144278608
priority: high
parent: null
branch: a-worker-updates-readme-md-before-it-opens
pullRequest: 607
createdAt: 2026-12-08T11:41:43.072Z
updatedAt: 2026-12-08T12:23:12.313Z
finishedAt: 2026-12-08T12:23:12.313Z
---

Six PRs in a row failed CI's readme check (#589, #592, #594, #599, #604, #605): each changed a command verb, MCP tool, setting or notice, and the worker opened the PR with README.md unchanged. Each miss costs a CI run and a main round trip.

Wanted: the worker learns before it pushes, not from CI.
- Run the readme-pr decision (scripts/release-checks-step.mjs readme-pr) locally, wired into pnpm check or the pre-push/pre-commit path, so a branch whose diff the CI check would refuse fails locally with the same message.
- The work-card skill (src/main/skills/work-card-skill.ts) says in one line: a change to what a person runs or sees updates README.md in the same PR.
Reuse the CI check's predicate, never a second copy of it (errors-rule-1).

<!-- comment 2026-12-08T12:11:11.044Z -->

Pull request #607 opened: pnpm check runs CI's README check, and /work-card says to update README.md https://github.com/naeemba/dashboard/pull/607

<!-- comment 2026-12-08T12:22:17.222Z -->

Review loop: 1 round, converged, ready to merge. Fixed: the pnpm check README line now says 'README.md unchanged' only when the refusal was actually printed, not when readme-step crashed (13125b7c, with a test); the coverage.mjs header now mentions the shared changed-files helper (4562b4f0). Nothing open, CI green on the head commit.

<!-- comment 2026-12-08T12:23:12.278Z -->

Pull request #607 merged: pnpm check runs CI's README check, and /work-card says to update README.md https://github.com/naeemba/dashboard/pull/607
