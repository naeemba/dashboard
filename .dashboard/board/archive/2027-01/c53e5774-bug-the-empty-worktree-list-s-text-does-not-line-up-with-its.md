---
id: c53e5774-5984-43fe-b16d-8f475445e12c
title: "[Bug] The empty worktree list's text does not line up with its heading"
column: Done
order: 884
priority: low
milestone: v3
parent: null
branch: bug-the-empty-worktree-list-s-text-does-not
pullRequest: 905
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2027-01-01T17:25:00.410Z
updatedAt: 2027-01-01T17:49:38.177Z
finishedAt: 2027-01-01T17:49:05.928Z
---

- What happens: with no worktrees, the text "Nothing in flight. A card moved into a column with an instruction starts one." does not start at the same left edge as the heading "Worktrees (0)". It should line up with it.
- How to see it: open the worktree list with no worktree in flight.
- Likely cause, read from the code and not seen in the app: a list in a dialog reaches 10px past the text on each side (`.dialog-body > ul` in `src/renderer/app/dialogs.css`), and its rows have 10px of padding to make up for it. The empty text is inside that list with no side padding, so it starts 10px left of the heading.
- Where: `.worktrees-empty` in `src/renderer/ship/worktrees.css`, drawn in `src/renderer/ship/worktree-view.ts`

<!-- comment 2027-01-01T17:26:19.522Z -->

Spec check: no problems. Read from the code, not seen in the app. The cause holds: .dialog-body > ul has margin 0 -10px (src/renderer/app/dialogs.css), rows make up for it with padding 7px 10px, and .worktrees-empty (src/renderer/ship/worktrees.css) has padding 8px 0, so its text starts 10px left of the heading. Side padding of 10px on .worktrees-empty is enough, and matches the rows. The heading's left edge is its icon, which is where the rows line up too. The other empty line in a dialog list, .search-empty, is an li with the row padding, so it does not have this bug. No DOM tests here: check it with a screenshot of the demo app with no worktrees. No files changed, nothing to commit.

<!-- comment 2027-01-01T17:26:23.869Z -->

Ship passed: The spec is clear and its likely cause matches the code: .worktrees-empty lacks the 10px side padding the list's rows have. No open questions; nothing changed.

<!-- comment 2027-01-01T17:32:35.415Z -->

Fixed in ba6bd5adb, pull request https://github.com/naeemba/dashboard/pull/905. Cause as on the card: .worktrees-empty had no side padding inside a list pulled out 10px. It is now padding: 8px 10px in src/renderer/ship/worktrees.css. New test scripts/worktrees-empty-alignment.test.mjs adds up the stylesheet values; it failed before (-10, expected 0) and passes now. It reads only the margin/padding shorthands in px, so a rewrite as padding-left would fail it. pnpm check all passed (9716 tests). Seen lined up in the demo app under the default theme and Mocha; before and after pictures are in the pull request. /simplify skipped: the fix is one CSS value.

<!-- comment 2027-01-01T17:32:40.343Z -->

Doing passed: The empty worktree list's text now lines up with its heading (10px side padding on .worktrees-empty). Pull request #905 is open with a test and screenshots; pnpm check passed.

<!-- comment 2027-01-01T17:32:53.250Z -->

Pull request #905 opened: [Fix] Line the empty worktree list's text up with its heading https://github.com/naeemba/dashboard/pull/905

<!-- comment 2027-01-01T17:48:20.606Z -->

Review loop on https://github.com/naeemba/dashboard/pull/905: no Must fix, one Suggestion, fixed in 29523b2c2 and its thread resolved. scripts/worktrees-empty-alignment.test.mjs no longer has its own CSS shorthand parser; it compares the list's side margin with the text's side padding directly, and still fails on the old padding. The CSS fix itself is unchanged. It still wants the padding shorthand: a rewrite as padding-left would fail it though the text lines up. Corrected the Tested lines of the description to match. All 7 CI checks pass on 29523b2c2, no conflict with main, marked ready. The reviewers read the CSS and the pull request's default-theme screenshots; nobody opened the dialog again in the app. Nothing turned down, no cards made, nothing to decide.

<!-- comment 2027-01-01T17:48:24.899Z -->

Review passed: Pull request #905 is ready to merge: the review found no must-fix, its one suggestion (a simpler test) is fixed in 29523b2c2, and all CI checks pass.

<!-- comment 2027-01-01T17:49:38.177Z -->

Pull request #905 merged: [Fix] Line the empty worktree list's text up with its heading https://github.com/naeemba/dashboard/pull/905
