---
id: c335c842-3d51-48f2-8a2e-ee23e99e24bd
title: "Guardrails: CI refuses card files in PR diffs, pre-commit stops without node_modules, release.sh waits for CI"
column: Done
order: 16.45771144278607
priority: high
parent: null
branch: guardrails-ci-refuses-card-files-in-pr-diff
pullRequest: 328
createdAt: 2026-11-18T10:59:27.088Z
updatedAt: 2026-11-18T11:32:27.543Z
finishedAt: 2026-11-18T11:32:27.543Z
---

From the retro over 30 sessions (main d8819041).
1. CI: a PR whose diff (against its merge base) touches .dashboard/board/ fails with a message saying to take main's copy. Card files leaked into 12+ PR diffs. Check git log first for any legitimate reason a PR carries a card file and exempt it.
2. scripts/pre-commit.mjs filesToCheck/runsTypecheck return nothing when toolsInstalled is false, so a fresh worktree commits unchecked (that is how a broken merge reached #196). Stop the commit and say to run pnpm install instead. Keep the existing tests passing and add one.
3. scripts/release.sh stops when CI is still running on the commit (around line 55); wait for every run on the commit to finish instead (agents made 13 gh run watch and 41 gh run list calls), then stop only if one failed.
Do not touch scripts/rebuild.sh: PR #325 is changing it.

<!-- comment 2026-11-18T11:11:18.933Z -->

Pull request #328 opened: Guardrails: CI refuses card files in PR diffs, pre-commit stops without node_modules, release.sh waits for CI https://github.com/naeemba/dashboard/pull/328

<!-- comment 2026-11-18T11:30:50.451Z -->

PR #328 review loop: floor-addressed after 2 rounds (round 1: 3 findings fixed; round 2: 1 low doc-wording finding in docs/workflow/README.md fixed by the last pass, not re-reviewed). Commits 22b38ad4, b0284084. No conflict with main, nothing blocked on a person. CI: 5/5 checks pass on head b0284084. Converged, ready to merge.

<!-- comment 2026-11-18T11:32:27.515Z -->

Pull request #328 merged: Guardrails: CI refuses card files in PR diffs, pre-commit stops without node_modules, release.sh waits for CI https://github.com/naeemba/dashboard/pull/328
