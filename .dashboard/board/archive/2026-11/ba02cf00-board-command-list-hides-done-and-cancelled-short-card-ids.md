---
id: ba02cf00-be53-4fba-b37b-0afa2b7f6c0b
title: "board command: list hides Done and Cancelled, short card ids, and usage says no git pull"
column: Done
order: 16.45273631840796
priority: high
parent: null
branch: board-command-list-hides-done-and-cancelled
pullRequest: 327
createdAt: 2026-11-18T10:59:14.942Z
updatedAt: 2026-11-18T11:23:12.333Z
finishedAt: 2026-11-18T11:23:12.333Z
---

From the retro over 30 sessions (main d8819041).
1. board list prints 313 lines / 52.7 KB (~13k tokens), 283 of them Done cards; called 45 times, 31 piped through grep. Hide Done and Cancelled by default; add --all and --column <name>. Keep a one-line footer saying how many were hidden and how to see them.
2. Accept a unique id prefix wherever an id is taken (selectionOf, src/shared/board/board.ts:70, matches exactly; 8-char prefixes failed with 'no card with id'). An ambiguous prefix is refused, naming the matches; refusal predicate exported from where it is decided (errors-rule-1).
3. Agents ran git pull before board writes 210 times, unneeded since the board syncs itself. Say plainly in the usage and in the seeded .dashboard/CLAUDE.md (bump its doc version so #317 rewrites the stale copies) that no git pull or push is needed around a board command.
Update docs/board.

<!-- comment 2026-11-18T11:09:27.509Z -->

Pull request #327 opened: board: list hides Done and Cancelled, short card ids, and usage says no git pull https://github.com/naeemba/dashboard/pull/327

<!-- comment 2026-11-18T11:22:30.468Z -->

Review loop on PR #327: converged, ready to merge. 1 round: review posted 3 findings (2 low, 1 nit), all fixed in 74b099b4 (list refusal names --all, docs/board README CLAUDE.md lines, card lookup dedup). Those fixes were not re-reviewed (floor). No conflicts with main. CI: 5/5 checks pass on head 74b099b4.

<!-- comment 2026-11-18T11:23:12.301Z -->

Pull request #327 merged: board: list hides Done and Cancelled, short card ids, and usage says no git pull https://github.com/naeemba/dashboard/pull/327
