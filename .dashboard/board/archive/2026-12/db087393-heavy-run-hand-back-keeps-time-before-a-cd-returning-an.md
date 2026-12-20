---
id: db087393-2b11-4cd9-b34e-f11a7b822f0b
title: Heavy-run hand-back keeps 'time (' before a cd, returning an unbalanced job line
column: Done
order: 528
priority: medium
parent: null
branch: heavy-run-hand-back-keeps-time-before-a-cd
pullRequest: 624
createdAt: 2026-12-08T11:20:22.422Z
updatedAt: 2026-12-09T13:25:42.416Z
finishedAt: 2026-12-09T13:25:42.416Z
---

A cd reached through time before its bracket is pushed with time ( included, so heavyPart hands back an unbalanced line: 'sed -i s/a/b/ x.ts && time (cd web && pnpm test)' registers 'time (cd web && pnpm test', and the job dies on a bash syntax error. Fix: push the cd's text from its verb on (the pattern parentheses uses) in heavyParts, src/main/workflow/heavy-runs.ts. Issue: https://github.com/naeemba/dashboard/issues/603 Review: https://github.com/naeemba/dashboard/pull/601#discussion_r4839949746

<!-- comment 2026-12-09T11:46:49.735Z -->

GitHub issue #603 (first bullet). Check main first: if already fixed, comment on #603 and say so. The PR says 'Refs #603' (the heredoc card b42cfeab closes it).

<!-- comment 2026-12-09T13:13:41.835Z -->

Pull request #624 opened: Heavy-run hand-back: a cd behind `time (` comes back balanced https://github.com/naeemba/dashboard/pull/624

<!-- comment 2026-12-09T13:24:48.368Z -->

Review loop: converged, ready to merge (floor-addressed after 1 round). One low thread fixed in c5202f22: fromCdVerb now reads the cd verb's text from invocation's rest, so one verb rule serves isCd and the hand-back. No threads open, no conflicts, CI green on c5202f22.

<!-- comment 2026-12-09T13:25:42.333Z -->

Pull request #624 merged: Heavy-run hand-back: a cd behind `time (` comes back balanced https://github.com/naeemba/dashboard/pull/624
