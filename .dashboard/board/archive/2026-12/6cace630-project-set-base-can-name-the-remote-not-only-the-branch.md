---
id: 6cace630-a65e-4efe-98bd-0d2de228a36f
title: project set --base can name the remote, not only the branch
column: Done
order: 564
priority: medium
parent: null
branch: project-set-base-can-name-the-remote-not-on
pullRequest: 664
createdAt: 2026-12-19T15:59:53.263Z
updatedAt: 2026-12-19T20:49:11.906Z
finishedAt: 2026-12-19T20:49:11.906Z
---

Friction f5921318 (insta-experiences, 12-18): its work lives on remote `gitlab`, base `develop`. `project set --base gitlab/develop` runs `git remote set-head github-deprecated gitlab/develop` and fails: --base cannot pick the remote. Ship then fetches the dead `github-deprecated` remote (publickey denied): one ship failed (ad15503f) and dashboard.log has about 25 "fetching github-deprecated failed, so the worktree is cut ... as last fetched and may be stale" warnings since 12-16.

Done when: --base accepts `<remote>/<branch>` (or the remote the base branch tracks is used), and the fetch, worktree cut and pull request lookups all use that remote. Test the parsing and the remote choice.

<!-- comment 2026-12-19T20:31:21.943Z -->

Pull request #664 opened: project set --base <remote>/<branch> makes that remote the project's https://github.com/naeemba/dashboard/pull/664

<!-- comment 2026-12-19T20:48:25.041Z -->

Pull request #664 merged: project set --base <remote>/<branch> makes that remote the project's https://github.com/naeemba/dashboard/pull/664

<!-- comment 2026-12-19T20:49:11.906Z -->

Review loop converged in 2 rounds, CI green on the head commit: ready to merge. Fixed: chosenRemote's rule restated in prose missed the named remote (90d5d7056); --base still called a branch in ProjectBase/synopsis/help (47912dfcf). Nothing open.
