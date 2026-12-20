---
id: e6f61bfb-9636-4f1f-b49c-767cf65bf107
title: Check exact dependency pins with a test
column: Done
order: 319
priority: low
parent: null
branch: check-exact-dependency-pins-with-a-test
pullRequest: 394
updatedAt: 2026-11-26T11:25:08.966Z
finishedAt: 2026-11-26T11:25:08.966Z
---

The holds in app/README are not enforced; dc08326 had to re-pin electron, the SDK and marked. A vitest that fails on a caret for held dependencies. (docs/review/2026-11-01.md D1)

<!-- comment 2026-11-26T11:10:21.658Z -->

Pull request #394 opened: Fail a test when a held dependency loses its exact pin https://github.com/naeemba/dashboard/pull/394

<!-- comment 2026-11-26T11:24:24.910Z -->

Converged, ready to merge. Review loop: 1 round, 3 low/nit findings, all fixed (README rewrap, exact prerelease pins accepted, HELD named as the record of exact holds); final check accepted all 3 commits. No conflict with main. CI passed on d7fbefc8.

<!-- comment 2026-11-26T11:25:08.944Z -->

Pull request #394 merged: Fail a test when a held dependency loses its exact pin https://github.com/naeemba/dashboard/pull/394
