---
id: ab730c34-c8fd-4cc9-b14e-b71981a86d66
title: "[Bug] A card added with n is lost when you press Enter on its title"
column: Done
order: 825
priority: high
parent: null
branch: bug-a-card-added-with-n-is-lost-when-you-pr
pullRequest: 840
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-29T15:12:23.480Z
updatedAt: 2026-12-29T15:57:49.936Z
finishedAt: 2026-12-29T15:57:49.936Z
---

- What happens: on any board, press `n`, type a title and press Enter, and the card is lost: it is never in the board's files. It should be saved in the column you added it to.
- How to see it: press `n` on a board, type a title, press Enter. Seen in a test copy of the app, on a board with Ideas / Building / Shipped and on one with Todo / Doing / QA. The merge code in v2.86.0 has the same line.
- Where: `src/shared/board/board-merge.ts`, `rebaseBoardChange`, the line `if (was && !found) continue;`
- Cause: `n` saves the board with the blank card (`addBlankCard` in `src/renderer/board/board-state.ts`). `parseCard` in `src/main/board/board-store.ts` drops a card with no title, so the board read from disk never has it. The save with the title then has the blank card in its base, and the merge reads "in the base, not on disk" as "deleted on disk", so it skips the card.
- Likely fix: a base card with a blank title was never on disk, so the merge counts it as new (`isTitle` in `src/shared/board/board.ts` is the check for a title). Not tried yet.
- Found in: work on card 375 (a card that enters a column with an instruction starts an agent), by hand in a test copy.

<!-- comment 2026-12-29T15:43:50.236Z -->

Pull request #840 opened: fix(board): keep a card added with n when Enter saves its title https://github.com/naeemba/dashboard/pull/840

<!-- comment 2026-12-29T15:56:33.600Z -->

Review of #840 converged, ready to merge: 1 round, 1 nit (a wrong test comment) fixed in 17727d0b9, nothing open, CI passed on the head commit.

<!-- comment 2026-12-29T15:57:49.803Z -->

Pull request #840 merged: fix(board): keep a card added with n when Enter saves its title https://github.com/naeemba/dashboard/pull/840
