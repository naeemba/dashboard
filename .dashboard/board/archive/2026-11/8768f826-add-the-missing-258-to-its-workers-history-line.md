---
id: 8768f826-7cfc-48b9-9805-a7b41ac23f2e
title: "Add the missing #258 to its workers history line"
column: Done
order: 249
priority: low
parent: null
branch: add-the-missing-258-to-its-workers-history
pullRequest: 310
createdAt: 2026-11-09T15:31:59.502Z
updatedAt: 2026-11-16T12:18:09.696Z
finishedAt: 2026-11-16T12:18:09.696Z
---

docs/workers/history.md:25, the #258 line has no pull request number, though the file's header asks for date, pull request, why. Cost: someone looking for why finished workers close themselves can't follow the line back to its PR. Issue: https://github.com/naeemba/dashboard/issues/269 Review: https://github.com/naeemba/dashboard/pull/267#discussion_r4514518235

<!-- comment 2026-11-16T12:01:07.454Z -->

From main-dashboard: also do card db6f510e in this same PR, since both are one-line docs fixes: renderer.ts's project-close comment should point at keys-decision-2, not CLAUDE.md. The PR says 'Closes #269', 'Closes #272' and 'Closes #286'. Do not bump the version.

<!-- comment 2026-11-16T12:03:46.472Z -->

PR #310: the history line now reads 2026-11-09 #258 (confirmed #258 is 'Report handed-over work to its main, and close finished worker panes'). Also carries card db6f510e's renderer.ts comment fix. Closes #269, #272, #286. No version bump.

<!-- comment 2026-11-16T12:04:05.689Z -->

Pull request #310 opened: Add #258 to its workers history line; point the project-close comment at keys-decision-2 https://github.com/naeemba/dashboard/pull/310

<!-- comment 2026-11-16T12:10:56.621Z -->

PR #310 review loop converged in 1 round with 0 findings, ready to merge. Main was merged in first to resolve a conflict on this card's file (344012e7). CI: 5/5 checks passed on head 344012e7.

<!-- comment 2026-11-16T12:18:09.671Z -->

Pull request #310 merged: Add #258 to its workers history line; point the project-close comment at keys-decision-2 https://github.com/naeemba/dashboard/pull/310
