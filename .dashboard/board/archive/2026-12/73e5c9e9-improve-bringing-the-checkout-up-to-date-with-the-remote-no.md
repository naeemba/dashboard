---
id: 73e5c9e9-5f98-44b2-8034-8c1483d110a7
title: "[Improve] Bringing the checkout up to date with the remote no longer holds the app still"
column: Done
order: 854
priority: high
milestone: v3
parent: null
branch: improve-bringing-the-checkout-up-to-date-wi
pullRequest: 874
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T09:51:39.155Z
updatedAt: 2026-12-31T11:47:03.282Z
finishedAt: 2026-12-31T11:47:03.282Z
---

- Now: when the board syncs, bringing the checkout up to date with the remote stops the app. `updateCheckout` was in three of the six longest freezes of the main process: 0.35, 0.29 and 0.28 s, and in another of 0.22 s. About half of each is `git restore`, `git clean` and the fast-forward, run through `gitNow` (synchronous). The rest is reading, merging and writing the board.
- Better: the same update runs without holding the main process, so typing and drawing go on during it.
- Keep:
  - No save is lost. The comment above `updateCheckout` says why it is synchronous: no save from the screen may land between putting the board's files back to HEAD and laying the checkout's own edits over the new one. A solution that awaits git must still never lose such a save.
  - Think of a write by the `board` command in the middle too: it is another process.
  - A fast-forward that fails puts the board back as it was.
- Done when:
  - No step of the update holds main for over 0.05 s on a board of about 860 cards, measured before and after with a repeatable script or the existing `scripts/performance` tools.
  - A save made during the update is kept, with a test that saves in the middle.
- If we leave it: the app stops for 0.2 to 0.35 s when a sync brings the checkout up to date.
- Where: `src/main/board/board-sync-git.ts` (`updateCheckout`)
- Found in: a one-hour recording of real use at v3 alpha 3, on 2026-12-31. Related, both done: 01357c34 (#866) and b5c421be (#867), which left this fast-forward in main.

<!-- comment 2026-12-31T10:48:21.503Z -->

PR #874 is open: https://github.com/naeemba/dashboard/pull/874 (human review needed: it changes how board files are replaced).

Done: updateCheckout works the new board out in a scratch folder in short steps, renames the changed files into the checkout, then fast-forwards without blocking. If a file it would replace changed meanwhile, it works the board out again. Reasoning: board-decision-39.

Longest hold, node scripts/performance/checkout-sync.mjs, 860 cards: before 84-130 ms in the quietest run and 419-679 ms in the busiest (load 50-70). After: 29-39 ms and 91-203 ms. After a last clean-up, 18 updates at load 11-31: 13 at 27-39 ms, 5 at 61-98 ms. So the 0.05 s goal is met on a typical update, not always on a loaded machine. Not measured again after merging main in.

Tests save at every waiting point, from the screen and straight to the card file, for a fast-forward that lands and one that fails. Main is merged in (conflicts in board-store.ts and decisions.md resolved); test, typecheck, lint and readme pass on the result.

Limits: another process can still lose a save written between the last look at a file and its rename. During a failed fast-forward the screen can briefly show the remote's newer cards, and a save then may leave the remote's newer comments on them. merge.autoStash is off for the board sync only, not for a ship or pr land. The installed app needs a rebuild and restart.

<!-- comment 2026-12-31T10:48:25.914Z -->

Ship passed: PR #874 is open and all checks pass: a typical checkout update now holds the app about 30 ms, and saves made during it are kept. On a loaded machine some updates still go over the 50 ms goal (5 of 18, 61-98 ms), so the person should decide whether that is enough.

<!-- comment 2026-12-31T10:48:36.694Z -->

Pull request #874 opened: [Improve] Keep the app going while the checkout is brought up to date https://github.com/naeemba/dashboard/pull/874

<!-- comment 2026-12-31T10:51:05.112Z -->

Doing passed: Already built in #874; nothing to do here.

<!-- comment 2026-12-31T11:01:50.880Z -->

The person accepted on 2026-12-31 that a busy machine still goes over the 50 ms goal (up to about 0.2 s): #874 merges once its review is clean and CI passes.

<!-- comment 2026-12-31T11:46:12.715Z -->

Review loop on PR #874 finished at a61ac6d09: ready to merge, all checks pass, Windows included.

Fixed: (1) a git lock during the update left the remote's board in the checkout and made the board command write an edit twice; (2) a failed update could lay the old board over a HEAD another process had just moved; (3) a card file saved half typed was deleted; (4) the test that timed out on Windows now builds its repository once and copies it, 22 s there against its 60 s limit, every wait and check kept; (5) a test for merge.autoStash off and the scratch folder clean-up; (6) two outdated reasons in a comment and a ship decision. Nothing was turned down. Main is merged in; this branch's decision is now board-decision-40.

Timing after the fixes, checkout-sync.mjs with 860 cards at load 23-29: longest hold 32-40 ms in six runs, under the 50 ms goal. Earlier runs on a busier machine went over it.

Card made: 9a379b49 (autoStash off for a ship and pr land).

For the person: one small gap is left. If a board command and the app update the checkout at the same moment and the app's update fails, the old board can land over the newer one, so a card just moved to Done could show in Todo again and be pushed that way. Closing it needs a lock between the two processes; no card made. The installed app needs a rebuild and restart.

<!-- comment 2026-12-31T11:46:16.673Z -->

Review passed: PR #874 is ready to merge: all 4 must-fixes and 2 suggestions are fixed, all checks pass including Windows, and the longest hold is 32-40 ms on 860 cards. The person decides whether the small gap left when two processes update the checkout at once needs a follow-up card.

<!-- comment 2026-12-31T11:47:03.282Z -->

Pull request #874 merged: [Improve] Keep the app going while the checkout is brought up to date https://github.com/naeemba/dashboard/pull/874
