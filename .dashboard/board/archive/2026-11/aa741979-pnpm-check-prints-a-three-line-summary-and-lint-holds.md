---
id: aa741979-c62a-4a7a-ba0f-7670d8c61afc
title: pnpm check prints a three-line summary, and lint holds markdown line width
column: Done
order: 272
priority: medium
parent: null
branch: pnpm-check-prints-a-three-line-summary-and
pullRequest: 336
createdAt: 2026-11-19T09:25:45.354Z
updatedAt: 2026-11-19T10:30:53.542Z
finishedAt: 2026-11-19T10:30:53.542Z
---

From the retro over the 10 worker sessions for #325-#333 (2026-11-18).
1. pnpm test | tail -5 ends on vitest's 'Isolate ... workers spawned' lines, so 5 sessions ran the whole suite twice to see the summary. Add a pnpm check script that runs test, typecheck and lint, writes the full output to a log file (path printed), and prints one summary line per check (pass/fail and counts). Point CLAUDE.md's Checks block and the work-card skill at it.
2. A review round on #331 went to rewrapping markdown lines twice. Add a markdown line-width check to pnpm lint, at the width the docs already use (measure it; pick the width nearly all of docs/ already meets, and fix the few lines over it in the same PR). Code blocks, tables and URLs are exempt.

<!-- comment 2026-11-19T09:39:32.613Z -->

Pull request #336 opened: pnpm check prints a line a check, and lint holds markdown to 100 columns https://github.com/naeemba/dashboard/pull/336

<!-- comment 2026-11-19T10:13:00.416Z -->

Review loop floor-addressed in 2 rounds (7 findings fixed in round 1, 2 low/nit in round 2: eslint-died lint row, plural moved to check.mjs); commits b3643cfb 48caffdd 860b4561. #335 merged meanwhile: main merged in (c3c4f42e), docs conflicts kept main's text rewrapped to 100, duplicate history lines dropped; pnpm check green, CI 5/5 pass on c3c4f42e. Still open: #334 must land first, then merge main in again. Otherwise converged, ready to merge.

<!-- comment 2026-11-19T10:29:17.458Z -->

#334 merged: main merged in again (60bc833c), 5 docs conflicts resolved to main's text and the changed paragraphs reflowed to 100; pnpm check green, CI 5/5 pass on 60bc833c, MERGEABLE. Converged, ready to merge.

<!-- comment 2026-11-19T10:30:53.524Z -->

Pull request #336 merged: pnpm check prints a line a check, and lint holds markdown to 100 columns https://github.com/naeemba/dashboard/pull/336
