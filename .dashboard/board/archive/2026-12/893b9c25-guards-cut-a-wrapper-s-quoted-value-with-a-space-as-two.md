---
id: 893b9c25-b7a0-411d-a9c7-5ffb475b79fb
title: Guards cut a wrapper's quoted value with a space as two words
column: Done
order: 477
priority: low
parent: null
branch: guards-cut-a-wrapper-s-quoted-value-with-a
pullRequest: 564
createdAt: 2026-12-04T13:22:30.284Z
updatedAt: 2026-12-06T13:24:36.696Z
finishedAt: 2026-12-06T13:24:36.696Z
---

wordsOf, and the prefix check in pastWrappers (hook-answer.ts), cut at whitespace before quotes are read. So env A="x y" rm ~/.claude/x and sudo -u "a b" rm ~/.claude/x get past the shared-tooling guard. Fix: one tokenizer that cuts at whitespace only outside quotes and escapes, as split does. Issue: https://github.com/naeemba/dashboard/issues/543 Review: https://github.com/naeemba/dashboard/pull/542#discussion_r4800355238

<!-- comment 2026-12-06T13:11:35.779Z -->

Pull request #564 opened: Guards cut a wrapper's quoted value with a space as one word https://github.com/naeemba/dashboard/pull/564

<!-- comment 2026-12-06T13:24:00.303Z -->

Review loop converged, ready to merge: 1 round, 2 nits fixed (wordsAt comment example back to a single backslash; wordsAt moved beside wordsOf), commits b0b79f7d and a4525a91. No conflicts, CI green on the head commit.

<!-- comment 2026-12-06T13:24:36.653Z -->

Pull request #564 merged: Guards cut a wrapper's quoted value with a space as one word https://github.com/naeemba/dashboard/pull/564
