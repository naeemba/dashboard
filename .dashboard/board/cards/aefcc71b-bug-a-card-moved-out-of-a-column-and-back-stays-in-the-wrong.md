---
id: aefcc71b-01ed-4dda-bcc1-4ac17dd161be
title: "[Bug] A card moved out of a column and back stays in the wrong column on origin while the checkout has uncommitted changes"
column: Backlog
order: 130
priority: high
parent: null
createdAt: 2026-12-29T16:57:06.054Z
updatedAt: 2026-12-29T16:57:06.054Z
---

- What happens: a card moved out of a column and back stays in the wrong column on origin while the project's checkout has uncommitted code changes. The app shows Doing, but origin/main's board keeps Review, so `board list` and colleagues see Review. Once the checkout can be brought up to origin, the card may jump to Review on this machine too (this last step is not tried).
- What should happen: origin's board has the card in the column it went back to.
- How to see it: with the project's checkout on main and a tracked code file changed, move a card from Doing to Review, then back to Doing. Compare the app with `board list`.
- How often: every time a column's run fails and sends its card back, while the checkout has such a change.
- Cause: `checkoutPending` takes the board at the checkout's HEAD as the base of the merge. HEAD stays old while the checkout cannot be fast-forwarded, so the move back equals the base and reads as no change, and origin's column is kept.
- Where: `src/main/board/board-sync-git.ts`, `checkoutPending` (its result goes to `rebaseBoardChange` in `src/shared/board/board-merge.ts`). Older than #839, which does not change these two files.
- Done when: after a move there and back with a changed file in the checkout, origin's board has the card in the column it went back to, with a test; and a stale checkout still never puts back a column it did not change (board-decision-5).
- Found in: the hands-on try of card 375033e5-9ced-41fd-a946-27a091bb0de1, https://github.com/naeemba/dashboard/pull/839
