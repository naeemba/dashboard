---
id: d646a183-6be1-4d24-847d-b4c18c3630ed
title: Refresh every project's stale .dashboard/CLAUDE.md (still says edit board.json)
column: Done
order: 16.442786069651742
priority: high
parent: null
branch: refresh-every-project-s-stale-dashboard-cla
pullRequest: 317
createdAt: 2026-11-17T12:20:25.662Z
updatedAt: 2026-11-17T13:28:28.014Z
finishedAt: 2026-11-17T13:28:28.014Z
---

seedBoardDirectory never overwrites, so 23 project .dashboard/CLAUDE.md files still tell agents to edit board.json by hand; the board guard now refuses that edit. Make the app rewrite the file it owns when its text changes (or stop writing it and rely on the session prompt), and delete the stale copies. Found by the md audit, 2026-11-17.

<!-- comment 2026-11-17T12:26:27.741Z -->

Pull request #317 opened: Rewrite the seeded .dashboard docs whenever they are not the current text https://github.com/naeemba/dashboard/pull/317

<!-- comment 2026-11-17T13:03:24.057Z -->

Converged, ready to merge. Before the loop: the card file was reverted to main's copy, and the rewritten seeded .dashboard docs are now committed and pushed to origin's default branch by the board sync where git tracks them (board-decision-8 updated). A seeded file that is a symlink is never written. Review loop: 3 rounds, floor-addressed, 8 findings fixed, 0 rejected, no conflict with main. Its last fix (README wording, low) had no re-review after it. CI 5/5 green on 5b9fcb4c. Caveat: a checkout on another branch made before the new text reached main shows the doc as modified until that branch takes main's copy.

<!-- comment 2026-11-17T13:12:20.509Z -->

A board read now rewrites a stale seeded doc only in a checkout on origin's default branch (or outside git); a feature-branch worktree keeps its copy until it merges main, so the worker's merge is not blocked. A missing doc is still written anywhere. The answer is kept a minute per folder so a stale branch does not spawn git on every read. board-decision-8 updated. Tests added (decision module, cache, git-level worktree case). Head 3c098883, CI 3/3 green. Ready to merge.

<!-- comment 2026-11-17T13:18:08.858Z -->

Re-review of the commits since 5b9fcb4c. New findings: 1 medium, 2 low. Both lows are fixed in c6d2a8cb: baseBranch has its comment back, and a shared gitNowOrNull replaces the duplicated wrapper. The step-4 thread was verified fixed and resolved. Open, for the owner: the medium. Where there is no origin default branch (no origin remote, or a default other than main or master), a stale doc is never rewritten and the sync cannot push it either. Head c6d2a8cb, CI green.

<!-- comment 2026-11-17T13:20:59.162Z -->

A repository with no origin default branch is now treated like outside git, so a stale seeded doc there is rewritten on any branch. Tests and board-decision-8 updated, and the last review thread is resolved. Head aab5cd73, CI green. No threads open. Ready to merge.

<!-- comment 2026-11-17T13:28:27.986Z -->

Pull request #317 merged: Rewrite the seeded .dashboard docs whenever they are not the current text https://github.com/naeemba/dashboard/pull/317
