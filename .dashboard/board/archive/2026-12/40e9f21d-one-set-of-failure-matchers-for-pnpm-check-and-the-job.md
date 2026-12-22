---
id: 40e9f21d-585a-407d-989c-bd17436f1752
title: One set of failure matchers for pnpm check and the job-finished message
column: Done
order: 685
priority: low
parent: null
branch: one-set-of-failure-matchers-for-pnpm-check
pullRequest: 538
createdAt: 2026-12-03T10:57:28.505Z
updatedAt: 2026-12-04T11:57:19.041Z
finishedAt: 2026-12-04T11:57:19.041Z
---

Follow-up from PR #518: src/main/jobs/job-failures.ts repeats the matchers in scripts/check.mjs (REASONS) because src/ cannot import from scripts/. Move them to one place both read (e.g. a plain .mjs or JSON under src/shared that check.mjs imports), so the two cannot drift.

<!-- comment 2026-12-04T11:46:16.819Z -->

Pull request #538 opened: One set of failure matchers for pnpm check and a job's Failed: block https://github.com/naeemba/dashboard/pull/538

<!-- comment 2026-12-04T11:56:38.261Z -->

Review loop converged in 2 rounds. Fixed in fe66dec3: the job log is now split on CRLF as well, so an eslint error in a Windows log is kept. That commit adds a test for it. Nothing is open and CI passed on the head commit. Converged, ready to merge.

<!-- comment 2026-12-04T11:57:19.007Z -->

Pull request #538 merged: One set of failure matchers for pnpm check and a job's Failed: block https://github.com/naeemba/dashboard/pull/538
