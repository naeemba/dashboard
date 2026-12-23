---
id: 1e94f5f2-b94a-47ab-a511-808eb899ac31
title: Hold workflow-rule-6's Windows skip spellings with a lint rule
column: Done
order: 747
priority: low
parent: null
createdAt: 2026-12-22T12:42:14.528Z
updatedAt: 2026-12-23T20:25:27.645Z
finishedAt: 2026-12-23T20:25:27.645Z
---

A bare it.runIf(process.platform !== 'win32'), it.skipIf(process.platform === 'win32') or describe.skipIf(process.platform === 'win32') in a test still passes lint, typecheck and CI. Only a reviewer who remembers workflow-rule-6 catches it, as with #375, #389 and #674. Two tested no-restricted-syntax selectors are in the review comment. They go in the src/main side's list in eslint.config.mjs, scoped to test files, with windows-skips.ts exempt and a probe in eslint.config.test.ts. Issue: https://github.com/naeemba/dashboard/issues/712 Review: https://github.com/naeemba/dashboard/pull/710#discussion_r5017262028

<!-- comment 2026-12-23T20:25:10.658Z -->

Done by commit 71a7a3e7e, on main.
