---
id: 025d5884-2657-45cc-ba33-28103041bcc5
title: "One card-id reader for every door: short ids work everywhere"
column: Done
order: 362
priority: urgent
parent: null
branch: one-card-id-reader-for-every-door-short-ids
pullRequest: 438
createdAt: 2026-11-28T18:46:25.943Z
updatedAt: 2026-11-28T20:15:29.297Z
finishedAt: 2026-11-28T20:15:29.297Z
---

Retro 2026-11-28: pane start --card 6392d997 answered 'card 6392d997 is not on the board' while board show took it. #429 added wholeId (src/main/board/board-cli.ts:148) by hand at each door: withWholeId in board-program.ts:48, card.move (move.ts:56), card.review (review.ts:30), pane start's --after (actions/pane/queue.ts:168). pane start's cardId was missed and reaches cardGone in pane-pool.ts:141 as typed. Wanted: card ids resolved once where they enter an action (one card-id reader every action input uses for id, cardId, after), ambiguity refused there; delete the per-action wholeId calls; a test in the style of bypasses.test.ts that fails if an action takes a card id without it. Check every action and command that takes a card id: board verbs, pane start/finish/claim --card, ship, review, the MCP tools, pane landed --card.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T19:18:22.495Z -->

Pull request #438 opened: One card-id reader for every door: short ids work everywhere https://github.com/naeemba/dashboard/pull/438

<!-- comment 2026-11-28T20:14:15.285Z -->

Review loop on #438 ended floor-addressed after 1 round: converged, ready to merge. The review posted 3 threads, all at or below the low floor, and all 3 were fixed: a test pinning a queued pane start --card to the card id made whole at queue time, cardIds typed as keyof Input so a misspelled field fails the typecheck, and the short-id tests now build boards with the shared board() helper (queue.test.ts left for #440). Commits 1e1c28cc, 42c81656, dd04efb9, all accepted by the final check. No conflict with main. CI passed on dd04efb9. Step 1 printed: was ready.

<!-- comment 2026-11-28T20:15:29.269Z -->

Pull request #438 merged: One card-id reader for every door: short ids work everywhere https://github.com/naeemba/dashboard/pull/438
