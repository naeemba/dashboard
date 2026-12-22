---
id: b0491b48-050e-42bc-833c-f0446cf0f495
title: Heavy-run guard treats a test runner rooted at / or $HOME as a whole suite
column: Done
order: 16.781094527363184
priority: high
parent: null
branch: heavy-run-guard-treats-a-test-runner-rooted
pullRequest: 561
createdAt: 2026-12-06T12:07:21.092Z
updatedAt: 2026-12-06T13:23:36.553Z
finishedAt: 2026-12-06T13:23:36.553Z
---

2026-12-06: the kernel killed a review agent's 'node_modules/.bin/vitest run --root / /tmp/pr558/probe.test.ts' at 3.5G in pane 2:1's 4G scope. One file passed the guard as a narrow run, but --root / (or --dir /, a root of $HOME or /tmp) makes vitest/jest crawl everything from there. Probably also what the earlier 3.6G 'MainThread' kills were (12-03, 12-04): check their command lines in the memory-kill entries. Treat --root/--dir/--rootDir pointing at /, $HOME or /tmp as heavy (send to the job queue, where the cap is wider), or refuse with: put the probe test in the worktree. Fix in the shared reader with the other heavy rules; test it.

<!-- comment 2026-12-06T12:42:35.905Z -->

Pull request #561 opened: Heavy-run guard treats a test runner rooted at /, home or /tmp as heavy https://github.com/naeemba/dashboard/pull/561

<!-- comment 2026-12-06T13:22:46.278Z -->

Review loop converged, ready to merge. It ran 2 rounds and addressed 9 findings, none rejected (commits 94e2f2ed 76ba734c b2a45f09 bf587d1b df311743). Round 2's fixes: --root ~/../tmp is now read through resolveWord instead of as /tmp, tests added for the Windows drive root and pnpm --dir ~, a docs bullet rewrapped. Nothing left open, CI green on the head commit.

<!-- comment 2026-12-06T13:23:36.461Z -->

Pull request #561 merged: Heavy-run guard treats a test runner rooted at /, home or /tmp as heavy https://github.com/naeemba/dashboard/pull/561
