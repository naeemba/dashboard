---
id: 6bba7353-cf18-474e-88a6-5b1b37d5fb9d
title: "[Bug] The title box closes and your text is lost when the board changes while you type a new card's title"
column: Done
order: 861
priority: medium
parent: null
branch: bug-the-title-box-closes-and-your-text-is-l
pullRequest: 883
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T15:38:47.359Z
updatedAt: 2026-12-31T14:36:37.276Z
finishedAt: 2026-12-31T14:36:27.321Z
---

- What happens: you press `n` and start typing a card's title. While you type, something else writes the board (an agent runs `board move`). The box closes, and the blank card and what you typed are gone. The box should stay open with your text in it.
- How to see it: press `n` on a board, type part of a title, and run `board move <id> <column>` from a terminal before you press Enter. From reading the code, not reproduced in the app.
- Also: the same happens if the board on disk differed from the screen's when you pressed `n`, since main's answer makes `save()` read the board again.
- Where: `landRead` in `src/renderer/board/board-view.ts`
- Cause: `landRead` puts the re-read board on screen. `parseCard` in `src/main/board/board-store.ts` drops a card with no title, so the blank card is not on that board. `reloadBoard` in `src/renderer/board/board-state.ts` then has no card to follow, and `landRead` sets `editing` to null.
- Likely fix: keep the open untitled card through a re-read. Not tried yet.
- Found in: work on card ab730c34 (a card added with `n` is lost when you press Enter on its title).

<!-- comment 2026-12-31T14:07:15.481Z -->

Spec check, from reading the code only: nothing was run or changed. The cause is as the card says: parseCard drops the untitled card, reloadBoard then has no card to follow, and landRead closes the box. The "Also" line is right too: board:write answers with a board when the merge differs, and save() then reads again. No question for the person.

Three things the card leaves out, for the builder:
1. Undo. reloadBoard goes through loadBoard, which sets previous to null and nextChangeIsAutomatic to false. If only the card is kept, typing the title becomes an undo step of its own, and pressing u afterwards brings back a blank, untitled row. After a re-read, u must never leave a blank card (the rule the addBlankCard test in board-state.test.ts states).
2. Where to keep it. Put the untitled card back on the read board in reloadBoard, before its sameBoard check. Then a re-read that changed only a run or pull request mark still counts as the same board and keeps the undo step. Keep the whole card (id, milestone), and only through a re-read: an arrival (fresh) still closes the box. The merge in main already ignores an untitled card in the base (withoutUntitled), so saves.read may be given the board with it.
3. The column can be gone. If the other write removed or renamed the column the card was in, the card still needs a column on the new board, or the text is lost the same way.

Check: reloadBoard can be tested in board-state.test.ts (card kept and selected, undo after the title, column gone). The box, text and caret staying need a hand check, as there are no DOM tests.

<!-- comment 2026-12-31T14:07:19.461Z -->

Ship passed: The card is right about the cause and clear enough to build, with no question for the person. Three gaps are in the comment for the builder: undo must not bring back a blank row, the card should be kept in reloadBoard before its sameBoard check, and its column may be gone.

<!-- comment 2026-12-31T14:20:40.869Z -->

Built in commit 5d58d3afd, pull request https://github.com/naeemba/dashboard/pull/883.
- Change: reloadBoard (src/renderer/board/board-state.ts) puts the untitled card back at the foot of its column before the sameBoard check. Column gone: Backlog, or the first not-started column. Undo after naming takes the whole card away, never leaving a blank one. An arrival still drops it. docs/board/README.md updated.
- Checked: pnpm check passes; four new tests, two failed before the fix. Demo app, cards added by the board command mid-typing: before, box closed and text gone; after, text, caret and focus survived two re-reads, Enter saved, u removed the card. Same run again under Catppuccin Mocha.
- Not covered by a test: a column renamed while you type. CI on the pull request was not waited for. The installed app needs a rebuild and restart to get the fix.

<!-- comment 2026-12-31T14:20:44.855Z -->

Doing passed: The title box now stays open with its text when the board is re-read while you name a new card. Pull request #883 is open, pnpm check passes and the fix was seen working in a demo app; CI was not waited for.

<!-- comment 2026-12-31T14:20:52.245Z -->

Pull request #883 opened: [Fix] Keep a new card's title box open when the board changes https://github.com/naeemba/dashboard/pull/883

<!-- comment 2026-12-31T14:35:48.124Z -->

Review loop on pull request #883: ready to merge at 55a11d00a. No bug found in the code.
- Fixed: the undo test passed even when undo did nothing. It now compares the whole board, and was seen to fail with the undo step taken out. No app code changed in the review.
- Turned down: rebuilding reloadBoard on addBlankCard (u would lose the row you were on, and the card's created time would reset). Tests for a column renamed or removed while typing (a reviewer ran both cases and they were right; the tests would still pass if they broke).
- Turned down, but worth knowing: if the column is taken away while you type, the card goes to Backlog when the re-read comes before Enter, but stays in its old column, shown as unlisted, when Enter comes first. board-decision-22 describes the second. The text is kept either way.
- Checked: all CI jobs pass on 55a11d00a, tests included; pnpm check passes locally. The review did not open the app: that the box, text and caret stay rests on the demo run in comment #3.
- No cards made. The installed app needs a rebuild and restart to get the fix.

<!-- comment 2026-12-31T14:35:52.493Z -->

Review passed: Pull request #883 is ready to merge: the review found no bug in the code, its one suggestion (a weak undo test) is fixed in 55a11d00a, and all CI checks pass. The review did not open the app itself.

<!-- comment 2026-12-31T14:36:27.320Z -->

Pull request #883 merged: [Fix] Keep a new card's title box open when the board changes https://github.com/naeemba/dashboard/pull/883

<!-- comment 2026-12-31T14:36:37.276Z -->

Pull request #883 merged: [Fix] Keep a new card's title box open when the board changes https://github.com/naeemba/dashboard/pull/883
