---
id: 9cd31d20-59e2-46fd-a196-9d00dc895e5f
title: Write the board as operations against a fresh read in main
column: Done
order: 16.16417910447761
priority: high
parent: null
branch: work-board-card-9cd31d20-59e2-46fd-a196-9d0
pullRequest: 183
updatedAt: 2026-11-02T01:39:11.565Z
finishedAt: 2026-11-02T01:39:11.565Z
---

board-view.ts:268 saves the whole in-memory board and can erase an agent's board move made just before. Send move/set/comment to main and apply them to a fresh read, like runBoardCommandOnLatest. Cost medium. (docs/review/2026-11-01.md R2)

<!-- comment 2026-11-02T01:39:11.565Z -->

Shipped in PR #183: board:write takes the screen's last-read board beside the new one, and main replays the card-by-card change onto a fresh read (rebaseBoardChange in board-merge.ts), so a card the board command moved is no longer erased by the app's next save. board.json format unchanged.
