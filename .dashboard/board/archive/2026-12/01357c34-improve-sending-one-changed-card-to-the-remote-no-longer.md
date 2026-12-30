---
id: 01357c34-6747-487b-a442-7d504672db91
title: "[Improve] Sending one changed card to the remote no longer parses the whole board"
column: Done
order: 844
priority: high
milestone: v3
parent: null
branch: improve-sending-one-changed-card-to-the-rem
pullRequest: 866
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-30T14:57:24.206Z
updatedAt: 2026-12-30T15:56:52.808Z
finishedAt: 2026-12-30T15:56:52.808Z
---

- Now: each board sync (a card moved or commented by the app or the command) reads the fetched board out of a temporary work folder. Every card file there is new to `readBoard`'s memory, so all 800 or so cards are parsed again. That held the main process for 0.3 to 0.4 s each time, about 5 s in 50 minutes, and with workflows it happens on every move.
- Better: only the cards that differ from what is already known are parsed, for example by git's own id of each file.
- Keep: the scratch copy stays as safe as today. A wrongly remembered card would be pushed for everyone.
- Done when: a sync of one changed card on a board of 800 cards parses that card and not the others; what is written and pushed is the same as before, with a test; before and after numbers are in `docs/performance/history.md`.
- If we leave it: the app stops for 0.3 to 0.4 s on every card move or comment.
- Where: `src/main/board/board-publish-git.ts` (`boardAt`)
- Found in: a 50-minute CPU recording of the installed app at v3.0.0-alpha.2 with real projects, 2026-12-30

<!-- comment 2026-12-30T15:22:47.353Z -->

PR #866 (https://github.com/naeemba/dashboard/pull/866), commit 13e8056e2. The fix is in src/main/board/board-files.ts, not boardAt: a parsed or written card is reused from any folder kept in memory, only when its path and whole text (or all its fields) match (board-decision-37). Compared by text, not git's id: the files are read anyway. Scratch folder, commit and push code untouched.

863 cards, medians: cards parsed 864 -> 1, written out as text 863 -> 1, longest hold 138 -> 99 ms, holds over 20 ms summed 388 -> 216 ms, whole sync 545 -> 372 ms. Taken at load 18 to 27, just before a small tidy-up of the lookup, not repeated.

Left: holds are shorter, not gone, and what remains was not profiled. The first sync after a launch still writes every card out as text (holds 459 -> 353 ms, longest no shorter). Two new tests; the one on a sync uses a board of two cards. pnpm check passed. Not tried in the running app, which needs a rebuild and restart. Marked for human review.

<!-- comment 2026-12-30T15:22:51.932Z -->

Ship passed: PR #866 is open: a sync of one changed card parses 1 card instead of 864, and pushes the same as before; pnpm check passed. The app still stops for about 0.1 s at longest (was 0.14 s), and the PR needs a human review.

<!-- comment 2026-12-30T15:23:55.859Z -->

Pull request #866 opened: [Improve] Parse only the changed cards when a board syncs https://github.com/naeemba/dashboard/pull/866

<!-- comment 2026-12-30T15:43:56.594Z -->

Review loop converged, ready to merge: PR #866, 1 round, 2 small findings, both fixed (the sync test now also holds that only the changed card is written out as text, dbafc6aa2; a line in docs/board/history.md, 691e229bc). No app code changed in the loop. CI passed on 691e229bc. Nothing left open; the merge is the user's.

<!-- comment 2026-12-30T15:56:52.807Z -->

Pull request #866 merged: [Improve] Parse only the changed cards when a board syncs https://github.com/naeemba/dashboard/pull/866
