---
id: 18192626-b88c-40db-a3c5-625b0ef985fe
title: Guards read a nested shell body as the outer shell hands it on
column: Done
order: 693
priority: low
parent: null
branch: guards-read-a-nested-shell-body-as-the-oute
pullRequest: 562
createdAt: 2026-12-04T13:22:23.504Z
updatedAt: 2026-12-06T13:05:37.195Z
finishedAt: 2026-12-06T13:05:37.195Z
---

A sh -c, bash -c or powershell -Command body keeps the backslashes the outer bash consumes (shellBody in hook-answer.ts only takes off its outer quotes). So sh -c "rm \"$HOME/.claude/x\"" and bash -c "rm ~/.cl\\aude/x" get past the shared-tooling guard. Fix: dequote a double-quoted body before handing it on, then turn backslashes into slashes for cmd and PowerShell. Issue: https://github.com/naeemba/dashboard/issues/543 Review: https://github.com/naeemba/dashboard/pull/542#discussion_r4800355495

<!-- comment 2026-12-06T12:54:35.779Z -->

Pull request #562 opened: Guards dequote a cmd or PowerShell body as bash hands it on https://github.com/naeemba/dashboard/pull/562

<!-- comment 2026-12-06T13:04:32.719Z -->

Review loop converged in 2 rounds, ready to merge. Fixed: workflow decisions doc now says a cmd/PowerShell body is dequoted before backslashes turn to slashes (2f928ae8). Rejected as out of scope: hook-answer.ts:209 gap, which predates this PR and is in the follow-up issue. CI green on the head commit.

<!-- comment 2026-12-06T13:05:37.131Z -->

Pull request #562 merged: Guards dequote a cmd or PowerShell body as bash hands it on https://github.com/naeemba/dashboard/pull/562
