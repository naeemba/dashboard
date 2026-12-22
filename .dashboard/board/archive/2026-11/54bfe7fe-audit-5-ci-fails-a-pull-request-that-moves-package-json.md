---
id: 54bfe7fe-26b7-404d-880c-194b08f3e6c0
title: "Audit 5: CI fails a pull request that moves package.json version"
column: Done
order: 16.34328358208955
priority: high
parent: null
branch: work-board-card-54bfe7fe-26b7-404d-880c-194
pullRequest: 277
createdAt: 2026-11-09T15:32:55.346Z
updatedAt: 2026-11-09T20:55:33.693Z
finishedAt: 2026-11-09T20:55:33.693Z
---

A CI step compares package.json version with the base branch and fails a pull request that changed it, except the release workflow's commit. workflow-rule-3.

From the CLAUDE.md audit, docs/workflow/claude-md-audit.md (card fad098f2). The rule stays in CLAUDE.md until card 13 deletes it.

<!-- comment 2026-11-09T16:19:15.724Z -->

Shipped in #277: CI step 'Refuse a moved version' (scripts/version-unchanged.mjs + step, tested) fails a pull request whose merge commit's package.json version differs from its base. Push-to-main runs (Release's commit) skip it. CLAUDE.md line left for Audit 13.

<!-- comment 2026-11-09T20:55:33.693Z -->

Pull request #277 merged: Audit 5: CI fails a pull request that moves package.json version https://github.com/naeemba/dashboard/pull/277
