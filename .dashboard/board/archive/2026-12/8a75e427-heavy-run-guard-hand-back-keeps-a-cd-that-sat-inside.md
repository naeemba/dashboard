---
id: 8a75e427-c6a2-484d-ac8a-a05f9ccb13aa
title: Heavy-run guard hand-back keeps a cd that sat inside parentheses
column: Done
order: 507
priority: medium
parent: null
branch: heavy-run-guard-hand-back-keeps-a-cd-that-s
pullRequest: 601
createdAt: 2026-12-07T14:22:51.523Z
updatedAt: 2026-12-08T11:30:10.841Z
finishedAt: 2026-12-08T11:30:10.841Z
---

heavyParts (src/main/workflow/heavy-runs.ts) reads a cd inside a ( ... ) subshell as one that moved the shell. (cd web && sed -i s/a/b/ x.ts) && pnpm test is handed back as job run -- 'cd web && pnpm test': the line ran the root suite, the job runs web's suite instead. Fix: keep only a cd outside any parentheses, read before the brackets are stripped; add the line to heavy-runs.test.ts. Issue: https://github.com/naeemba/dashboard/issues/588 Review: https://github.com/naeemba/dashboard/pull/583#discussion_r4826669374

<!-- comment 2026-12-08T11:15:10.107Z -->

Pull request #601 opened: Heavy-run guard: a cd inside ( … ) or sh -c ends there in the hand-back https://github.com/naeemba/dashboard/pull/601

<!-- comment 2026-12-08T11:29:30.118Z -->

Review loop converged in 3 rounds, ready to merge. c2625747 counts brackets on quote-masked text, shares one subshell walk, tidies comments, pins the guard answer in a test. Two out-of-scope threads rejected (wrapper text before a cd's bracket; heredoc bodies), both already behaviour on main. CI green on the head commit.

<!-- comment 2026-12-08T11:30:10.807Z -->

Pull request #601 merged: Heavy-run guard: a cd inside ( … ) or sh -c ends there in the hand-back https://github.com/naeemba/dashboard/pull/601
