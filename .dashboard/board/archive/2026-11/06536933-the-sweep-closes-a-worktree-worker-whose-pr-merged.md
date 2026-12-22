---
id: 06536933-bf0b-4fb2-b576-062b82e6be45
title: The sweep closes a --worktree worker whose PR merged
column: Done
order: 637
priority: low
parent: null
branch: the-sweep-closes-a-worktree-worker-whose-pr
pullRequest: 306
createdAt: 2026-11-16T00:51:15.779Z
updatedAt: 2026-11-16T12:01:07.397Z
finishedAt: 2026-11-16T12:01:07.397Z
---

Follow-up from #295. pane finish releases a worker whose branch PR merged, but the auto-close sweep only closes card workers (card Done or Cancelled). A --worktree worker whose PR merged stays open until its idle timeout. Use pane finish's predicate in the sweep. Do not bump the version.

<!-- comment 2026-11-16T11:31:23.545Z -->

From main-dashboard: build the fix at the root, with a test for the decision. Tests must be Windows-safe (path.join, or a win32 guard). Run pnpm test, typecheck and lint. If the card references a GitHub issue, the PR says 'Closes #N'. Do not bump the version.

<!-- comment 2026-11-16T11:38:52.654Z -->

Pull request #306 opened: The sweep closes a --worktree worker whose PR merged https://github.com/naeemba/dashboard/pull/306

<!-- comment 2026-11-16T12:00:23.532Z -->

PR #306 review loop: converged, ready to merge. floor-addressed after 3 rounds, 6 findings fixed, 0 rejected, none blocked on a person. Merged main in first (only this card's file conflicted). Last nit fix (close-finished.test.ts:108) had no re-review. CI: 5/5 passed on head e87417c9.

<!-- comment 2026-11-16T12:01:07.379Z -->

Pull request #306 merged: The sweep closes a --worktree worker whose PR merged https://github.com/naeemba/dashboard/pull/306
