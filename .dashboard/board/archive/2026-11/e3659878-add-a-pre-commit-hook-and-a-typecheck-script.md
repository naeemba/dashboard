---
id: e3659878-4263-4237-8058-465eb48ca709
title: Add a pre-commit hook and a typecheck script
column: Done
order: 233
priority: medium
parent: null
branch: add-a-pre-commit-hook-and-a-typecheck-scrip
pullRequest: 293
createdAt: 2026-11-15T23:35:41.493Z
updatedAt: 2026-11-16T00:18:51.031Z
finishedAt: 2026-11-16T00:18:51.031Z
---

From the 30-session retro (2026-11-16):
- package.json has `lint` and `test` but no `typecheck`, so `tsc --noEmit` runs only in CI.
- There is no pre-commit hook. Worker 2c34293e hit an eslint error mid-edit ("'wholePath' is defined but never used").
- Windows-only test failures (Unix paths in tests) reached #288 and #289 after the review loop had finished; only CI's windows-latest job caught them.

Want:
- `"typecheck": "tsc --noEmit"`;
- a pre-commit hook running lint and typecheck on staged files;
- a review-checklist line: tests touching paths or processes use path.join or skip on win32, like the neighbouring files.

<!-- comment 2026-11-15T23:56:03.142Z -->

Note from main-dashboard: the app and the board command commit board cards from throwaway worktrees with no node_modules. The pre-commit hook must not run, slow down or fail those commits: skip when only .dashboard/ is staged, or when the tools are missing. Prefer a plain git hooks path (core.hooksPath set by a prepare script) over adding husky, unless there is a reason. Do not bump the version.

<!-- comment 2026-11-16T00:04:23.462Z -->

Pull request #293 opened: Add a pre-commit hook and a typecheck script https://github.com/naeemba/dashboard/pull/293

<!-- comment 2026-11-16T00:18:51.031Z -->

Pull request #293 merged: Add a pre-commit hook and a typecheck script https://github.com/naeemba/dashboard/pull/293
