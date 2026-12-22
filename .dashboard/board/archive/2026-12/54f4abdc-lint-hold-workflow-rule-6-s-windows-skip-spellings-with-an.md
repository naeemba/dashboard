---
id: 54f4abdc-7e9a-4933-aaa1-87d41f69b015
title: "Lint: hold workflow-rule-6's Windows skip spellings with an eslint rule"
column: Done
order: 726
priority: low
parent: null
branch: lint-hold-workflow-rule-6-s-windows-skip-sp
pullRequest: 721
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-22T12:47:34.085Z
updatedAt: 2026-12-22T13:23:49.200Z
finishedAt: 2026-12-22T13:23:26.784Z
---

Issue #712, from #710's review. Add a no-restricted-syntax (or local) eslint rule for *.test.ts that refuses a bare it.runIf/it.skipIf/describe.runIf on process.platform === 'win32' and points at the named skips in windows-skips.ts. Fix any existing hits first. Closes #712.

<!-- comment 2026-12-22T12:50:55.545Z -->

Stopped before building: overlaps #717 (tests-replace-fixed-sleeps) on the same block. The rule has to go into eslint.config.mjs's side() no-restricted-syntax list for src/main test files (a separate no-restricted-syntax block would replace the import-boundary selectors, per the review comment on #710). #717 changes that same side() function (adds a `tests` flag and sleepInTest) and adds the per-side `*.test.ts` blocks, and it appends a describe to eslint.config.test.ts. Existing hits: none. The only win32 runIf/skipIf calls in tests are the allowed Windows twins, it.runIf(process.platform === 'win32'), in whole-path.test.ts and heavy-runs.test.ts. Plan once #717 lands: add the two selectors from the #710 review (skipIf on === 'win32', runIf on !== 'win32') to the main side's `tests` list, add a probe to eslint.config.test.ts, and change workflow-rule-6's closing line to say lint holds the spelling.

<!-- comment 2026-12-22T13:10:48.638Z -->

Pull request #721 opened: Refuse a bare Windows skip in a main test with lint https://github.com/naeemba/dashboard/pull/721

<!-- comment 2026-12-22T13:11:25.957Z -->

Pull request #721 opened: Refuse a bare Windows skip in a main test with lint https://github.com/naeemba/dashboard/pull/721

<!-- comment 2026-12-22T13:22:29.438Z -->

Review loop converged in 1 round, ready to merge. Round 1 fixed one low finding in 0ae829327: the two Windows skip selectors now also catch the loose operators (== and !=), with probes added in eslint.config.test.ts. Nothing open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-22T13:23:26.691Z -->

Pull request #721 merged: Refuse a bare Windows skip in a main test with lint https://github.com/naeemba/dashboard/pull/721

<!-- comment 2026-12-22T13:23:49.005Z -->

Pull request #721 merged: Refuse a bare Windows skip in a main test with lint https://github.com/naeemba/dashboard/pull/721
