---
id: 9452d092-4dd7-4867-a63b-021168a2e3e4
title: "CI's board check passes a stacked pull request: it compares the board with main, not with the PR's base branch"
column: Done
order: 16.930348258706466
priority: high
parent: null
branch: ci-s-board-check-passes-a-stacked-pull-requ
pullRequest: 657
createdAt: 2026-12-19T18:37:21.213Z
updatedAt: 2026-12-19T20:18:28.423Z
finishedAt: 2026-12-19T20:18:28.423Z
---

PR #654 is stacked on #653 (its base is the-drawer-becomes-an-activity-bar-sessions), and CI's 'Refuse the board's files' step failed on it. scripts/board-unchanged-step.mjs is run with "$GITHUB_BASE_REF", so it compares the board with the Explorer branch. Every board write lands on main (workflow-rule-7), so board files that are main's own, carried into the stack by merges of main, read as the PR's changes: 77a09788, ba6b402a, e7a4e63b, edc75263. Its own hint even tells the agent to 'leave the board to' the feature branch, which is wrong.

The owner now wants dependent PRs stacked, so every stacked PR hits this. Fix: the board check (and its message) compare against the branch board writes land on, the repository's default branch (main), with the merge base taken from origin/main, whatever the PR's base is. Check the same assumption in any other base-ref step in .github/workflows/ci.yml (version-unchanged-step reads HEAD^1, the merge commit's first parent, which is the stack's base) and in the release/pr-land scripts. Test with a stacked case. Docs: workflow-rule-7's entry and the docs/workflow README line on CI.

<!-- comment 2026-12-19T18:47:20.304Z -->

Pull request #657 opened: CI's board, version and README checks compare with main's merge base, not the PR's base https://github.com/naeemba/dashboard/pull/657

<!-- comment 2026-12-19T19:34:41.546Z -->

Review loop converged, ready to merge: 4 rounds, 10 findings addressed, none rejected or open; CI green on c96f2dde. The scope grew within the card's own ask: the README check (pnpm readme and CI) and coverage.mjs now also use main's merge base through a shared scripts/main-base.mjs, and on a stacked PR they read only the PR's own files.

<!-- comment 2026-12-19T20:18:28.394Z -->

Pull request #657 merged: CI's board, version and README checks compare with main's merge base, not the PR's base https://github.com/naeemba/dashboard/pull/657
