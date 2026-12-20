---
id: 3322bc6c-8356-4a06-aaf6-d7183f72245b
title: Name the five suite-level Windows skips after their reason
column: Done
order: 320
priority: low
parent: null
branch: name-the-five-suite-level-windows-skips-aft
pullRequest: 395
createdAt: 2026-11-26T10:15:49.913Z
updatedAt: 2026-11-26T11:33:33.036Z
finishedAt: 2026-11-26T11:33:33.036Z
---

workflow-rule-6 now says never a bare it.skipIf with its reason in a comment, but five suites still skip with a bare describe.skipIf(process.platform === 'win32'), four with no reason: src/main/app/shell-path.test.ts:11, src/main/update/install.test.ts:69, src/main/panes/host-socket.test.ts:8, src/main/processes/launch-scopes.test.ts:8, src/main/workers/screen-host.test.ts:75. Cost: nobody can tell whether a suite could now run on Windows without rediscovering why it skips, and new suites copy the bare form. Fix: suite-level named skips in src/main/testing/windows-skips.ts, one per reason, plus a line in workflow-rule-6. Issue: https://github.com/naeemba/dashboard/issues/389 Review: https://github.com/naeemba/dashboard/pull/388#discussion_r4706819053

<!-- comment 2026-11-26T11:19:22.381Z -->

Pull request #395 opened: Name the five suite-level Windows skips after their reason https://github.com/naeemba/dashboard/pull/395

<!-- comment 2026-11-26T11:32:18.187Z -->

Converged, ready to merge. pr-loop: 1 round, floor-addressed. 1 nit fixed in aaf8ac78 (describe skips called suite-level skips, not twins); final check accepted it. Nothing open, nothing blocked on a person, no conflict with main. CI passed on aaf8ac78. screenHostSuite (!hasScreenHost, which is platform !== 'win32') still runs on Linux CI: 12 tests ran there.

<!-- comment 2026-11-26T11:33:33.008Z -->

Pull request #395 merged: Name the five suite-level Windows skips after their reason https://github.com/naeemba/dashboard/pull/395
