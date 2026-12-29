---
id: aefcc71b-01ed-4dda-bcc1-4ac17dd161be
title: "[Bug] A card moved out of a column and back stays in the wrong column on origin while the checkout has uncommitted changes"
column: Done
order: 830
priority: high
parent: null
branch: bug-a-card-moved-out-of-a-column-and-back-s
pullRequest: 846
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-29T16:57:06.054Z
updatedAt: 2026-12-29T22:42:02.585Z
finishedAt: 2026-12-29T22:42:02.585Z
---

- What happens: a card moved out of a column and back stays in the wrong column on origin while the project's checkout has uncommitted code changes. The app shows Doing, but origin/main's board keeps Review, so `board list` and colleagues see Review. Once the checkout can be brought up to origin, the card may jump to Review on this machine too (this last step is not tried).
- What should happen: origin's board has the card in the column it went back to.
- How to see it: with the project's checkout on main and a tracked code file changed, move a card from Doing to Review, then back to Doing. Compare the app with `board list`.
- How often: every time a column's run fails and sends its card back, while the checkout has such a change.
- Cause: `checkoutPending` takes the board at the checkout's HEAD as the base of the merge. HEAD stays old while the checkout cannot be fast-forwarded, so the move back equals the base and reads as no change, and origin's column is kept.
- Where: `src/main/board/board-sync-git.ts`, `checkoutPending` (its result goes to `rebaseBoardChange` in `src/shared/board/board-merge.ts`). Older than #839, which does not change these two files.
- Done when: after a move there and back with a changed file in the checkout, origin's board has the card in the column it went back to, with a test; and a stale checkout still never puts back a column it did not change (board-decision-5).
- Found in: the hands-on try of card 375033e5-9ced-41fd-a946-27a091bb0de1, https://github.com/naeemba/dashboard/pull/839

<!-- comment 2026-12-29T17:09:27.871Z -->

A second way to see it, reproduced in the re-review of #839 and the same before that pull request: with an uncommitted code edit in the checkout, move a card to Doing there, let a worker move it to Review from its worktree, then run board comment on it in the checkout. After the next sync origin has it back in Doing. From reading the code the cause looks the same, checkoutPending merging from the checkout's old HEAD.

<!-- comment 2026-12-29T22:04:57.147Z -->

Pull request #846 opened: Keep a card moved out of a column and back in that column on origin https://github.com/naeemba/dashboard/pull/846

<!-- comment 2026-12-29T22:40:57.728Z -->

Converged, ready to merge: PR #846, 3 review rounds, 10 findings handled, none rejected, no open threads, CI passed on def34e261. One medium finding was written down as a known limit in board-decision-5, not fixed in code: in a checkout that cannot be moved, move a card to Review, git stash, then comment on it before the next sync, and origin has it back in Todo. Also documented there: card order after a stash, and a card or column added then taken off again staying on origin.

<!-- comment 2026-12-29T22:42:02.312Z -->

Pull request #846 merged: Keep a card moved out of a column and back in that column on origin https://github.com/naeemba/dashboard/pull/846
