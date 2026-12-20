---
id: 6e7a6560-48ac-4a8e-a5d3-841d11e421f1
title: "checks: posixPathsOnly shared from src/main/testing/; check.log opens with the summary"
column: Done
order: 303
priority: medium
parent: null
branch: checks-posixpathsonly-shared-from-src-main
pullRequest: 373
createdAt: 2026-11-25T11:37:10.046Z
updatedAt: 2026-11-25T12:09:19.730Z
finishedAt: 2026-11-25T12:09:19.730Z
---

Retro. (1) #370's review loop added a test on POSIX paths that passed on Linux and failed Windows CI; the fix copied the local posixPathsOnly = it.skipIf(win32) from src/main/nvim/file-open.test.ts. Move it to src/main/testing/ beside temporaryFolder() and use it in both, and name it in the docs rule that covers Windows-portable tests (see card 43ceddd8 on Windows-portable tests; do not take on that whole card). (2) A worker sent pnpm check stdout to /dev/null and read check.log with head: it showed vitest preamble (a Vite configLoader warning), not the summary, costing 3 calls. scripts/check-step.mjs should write the summary block at the top of check.log too. Silence the configLoader warning if it is a one-line fix.

<!-- comment 2026-11-25T11:44:06.782Z -->

Pull request #373 opened: checks: posixPathsOnly shared from src/main/testing/; check.log opens with the summary https://github.com/naeemba/dashboard/pull/373

<!-- comment 2026-11-25T12:06:36.743Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 found 3 things and fixed all 3 in e6c4c9e9: check.log is written as each check finishes again, so a run cut short keeps its finished checks (medium); posixModesOnly moved beside posixPathsOnly in src/main/testing/windows-skips.ts (low); the imports went back to the top of the file (nit). Round 2 re-review was clean. CI passed on e6c4c9e9. No conflict with main. Scope note: the shared posixModesOnly (5 test files) goes beyond the card, which asked only for posixPathsOnly. It is a small change in the same style.

<!-- comment 2026-11-25T12:09:19.701Z -->

Pull request #373 merged: checks: posixPathsOnly shared from src/main/testing/; check.log opens with the summary https://github.com/naeemba/dashboard/pull/373
