---
id: ba6b402a-6b5f-4565-83f2-10ecebfdc096
title: The board writes cards as Markdown named <id8>-<slug>.md, finished ones archived by month, and converts the old JSON cards
column: Done
order: 16.935323383084576
priority: high
parent: null
branch: the-board-writes-cards-as-markdown-named-id
pullRequest: 662
createdAt: 2026-12-19T18:30:12.701Z
updatedAt: 2026-12-20T12:55:19.961Z
finishedAt: 2026-12-20T12:55:19.961Z
---

Step 2 of 2 of the board file redesign. It starts only once step 1 (card 77a09788, the reader and the serializer) is merged and in a release, so every machine can read the new format before anything writes it. Read the research in the first comment on card e7a4e63b and step 1's decision entry.

- writeBoardFolder writes each card with cardToMarkdown to `cards/<id8>-<slug>.md`, or to `archive/<YYYY-MM>/<id8>-<slug>.md` when its column is Done or Cancelled. The month is when the card finished; store a finishedAt field so it never shifts. On a clash of the 8-character id, the name uses the full id.
- A card whose path changes (retitle, archive, back out of the archive when a pull request closes unmerged) is written at its new path before its old file is removed, the same order as today, so a stopped write leaves the card at least once. An unchanged card's file is never rewritten (byte compare).
- Conversion: the first write by this build converts every old `cards/<uuid>.json` in one commit through the existing publish to origin's main, then deletes the old files. Prove with real git in board-files.test.ts:
  - a branch holding the old JSON unchanged merges with main's conversion cleanly, both ways;
  - two branches each archiving a different card merge cleanly.
- Other projects convert on their next board write. Check board-guard.ts tests cover archive/.
- Docs: the board README lines naming cards/<id>.json, docs/workflow README and decisions for the release notes, and the comment at the top of board-files.ts.
The owner's bar: clean, carefully designed, no flaws.

<!-- comment 2026-12-19T18:32:14.464Z -->

Owner's go on 2026-12-19 to build it now while they're away. Branch from step 1's branch (the-board-reads-cards-stored-as-markdown-wi) once it has pushed its reader and serializer, merging it in again as it changes (merge, never rebase). Open the PR stacked on step 1's PR and say at the top: merge only after step 1 is merged and in a release.

<!-- comment 2026-12-19T18:33:54.615Z -->

Stacked PR: open it with --base the-board-reads-cards-stored-as-markdown-wi (step 1's branch), not main, so the review sees only step 2. Don't wait for step 1's review; merge step 1's branch in again whenever it gets fixes. GitHub retargets the PR to main once step 1 merges.

<!-- comment 2026-12-19T18:37:49.607Z -->

Not started: step 1's branch (the-board-reads-cards-stored-as-markdown-wi, card 77a09788) has pushed nothing on 2026-12-19: no origin branch, no commits off main locally, its worktree clean. Comment #1 says to branch from it once its reader and serializer (cardToMarkdown) are pushed, and this card's writer, conversion and tests all build on them in board-files.ts, the file step 1 changes. Ready to start on a go once step 1 has pushed. Plan: cardFilePath(card, takenId8s) gives cards/<id8>-<slug>.md, or archive/<YYYY-MM of finishedAt>/... for Done/Cancelled, and the full id when 8 characters clash. finishedAt is stamped by the board-store move into Done/Cancelled and cleared on the way out. writeBoardFolder walks cards/ and archive/*/ for both .json and .md, writes changed bytes at the new path first, then removes every parsed file the board no longer wants there, so old JSON is converted in the same write. Real-git tests in board-files.test.ts: old JSON branch against main's conversion, both ways, and two branches each archiving a different card. board-guard tests cover archive/.

<!-- comment 2026-12-19T19:21:41.142Z -->

Built on step 1's branch, with its review fixes merged in. The writer writes every card as Markdown at cards/<id8>-<slug>.md or archive/<YYYY-MM>/ by a finishedAt kept only in the file, and its first write converts the JSON. Real-git tests pass: the old JSON branch merges with main's conversion both ways, and two branches each archiving a different card merge cleanly. Measured on 635 cards: a Markdown read took 65 ms against 6 ms for JSON, and a write that changed nothing took 94 ms. A per-folder parse/serialize memo brings these to 5 ms and 11 ms. cardsAt's git show per card takes 1.2 s per ref; left as it is. pnpm check passes (6104 tests).

<!-- comment 2026-12-19T19:22:21.917Z -->

Pull request #662 opened: Write cards as Markdown named by short id and title, archive finished ones by month https://github.com/naeemba/dashboard/pull/662

<!-- comment 2026-12-19T19:42:55.445Z -->

Review loop converged in 2 rounds, ready to merge (after step 1 is merged and in a release). Round 1 fixed a clash fallback name that could overwrite another card's file, shortId splitting surrogate pairs (encodeURIComponent threw), two comments and a docs number mismatch. Round 2 made isCardSetAside match full-id and .2 fallback names, with a test, and listed the fallback in the README. Nothing rejected or open. CI green on the head commit. The card's ask and design are unchanged.

<!-- comment 2026-12-19T20:34:31.615Z -->

Pull request #662 merged: Write cards as Markdown named by short id and title, archive finished ones by month https://github.com/naeemba/dashboard/pull/662

<!-- comment 2026-12-20T12:55:19.961Z -->

v2.79.0 installed and running; this comment is the first board write on it, converting the board's JSON cards to Markdown.
