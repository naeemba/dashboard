---
id: 949dc491-8812-43b6-8f8e-059d120f2933
title: "v3 look: the board and its filter dialog"
column: Done
order: 872
priority: high
milestone: v3
parent: null
branch: v3-look-the-board-and-its-filter-dialog
pullRequest: 893
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T20:07:02.350Z
updatedAt: 2027-01-01T14:22:27.042Z
finishedAt: 2027-01-01T14:22:27.042Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Columns, cards, toolbar, milestone row
- Board filter dialog

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-31T15:22:35.519Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.

<!-- comment 2027-01-01T13:09:28.875Z -->

Spec check. I read the card, a8c7f3db, 8ca3c296, c165cec3 and d9a14654, the mockup's board in dark and light with its measurements, and the board's code, styles and docs. No files changed, nothing run in the app. Nothing stops the build. #889 and #890 are on this branch, so the order is met. "Behind appearance.v3" and "With the setting off" are void (comment 1).

**The mockup shows less than a card says today.** On 8ca3c296 the person kept what the app shows over what the mockup left out, so the same holds here. The person can overrule point 1 in the pull request.

1. Who works a card. The mockup draws only initials in a circle; today it reads "Naeem Baghi on terminal 2". Initials alone would make every card of one person read "NB". Draw the circle at the top right, keep the agent ("terminal 2") as a chip on the last row, and the whole label as the circle's tooltip. A card with only an agent has the chip alone.
2. Not in the mockup, and all of it stays: the parent line, the "shipped" line, the run line with its reason in full and its offer, the branch name, the pull request's status glyph (not only a green icon: failed and running must differ by shape), the age, the gear, Add a column, the words in an empty column, the search button's keycap, the filter's count and its reset.
3. The mockup shows a milestone on cards. It is off as shipped (board-decision-20): do not change DEFAULT_DISPLAY.
4. What does change, as approved: the priority stripe becomes priorityGlyph on the last row, the subtask bar becomes a chip reading 2/3, the lanes lose their fill and border, and a heading has columnGlyph with the count right after the name.

**Filter dialog: mostly done already**

5. dialogs-v3.css gives it the surface, colours and box, and docs/conventions lists the filter as moved. What is left is the rows: "on" and "off" in words become baseSwitch, and a value the left and right arrows change goes in valueControl. Not selectControl, which promises a menu it does not have. Use the drawings, not switchRow with its own onPress: the dialog itself holds the keyboard and swallows Tab.

**Easy to break**

6. board-view.ts finds clicks by class: .board-comments, .board-run and .board-run-offer. Keep those on the new chips, or a click on the comment count opens the card at its top. Use chip() without onPress, so a card gets no Tab stops and dragging still works.
7. The narrow row folds by .board-control-label, and baseButton names its text .base-name. Move the container rules along, or the labels never fold and the row overflows beside main. displayButton must stay one element across redraws, as its menu hangs on it.
8. Keep the .priority-* colours in board.css: the search list's priority tag reads --priority (card-search.ts, dialogs.css). Only the card's stripe goes.
9. Selected, marked (dashed yellow) and drop-above/below must still be told apart, also on one card at once. Selection and drop line both use box-shadow, so the drop rules stay after the selected one.
10. The manager's boards are this same view, so they change too. Look at them: ".cards-project h2" also hits every column heading there and wins over ".board-column h2". Restyle the project names above those boards here as well, since they are in board.css; the rest of the manager is 0100da78.
11. Set the base colours on the board through the list at the top of frame-v3.css, as .diff-panel does, not in a fourth copy (e94b1867). Keep --layer-background for the board's ground, or a see-through window turns solid.
12. contain-intrinsic-size guesses 220px a card (board-decision-18). If the new cards are clearly shorter, change the guess, and check that moving down a long column still keeps the selected card in sight.

**Also part of the change**

13. columnIcon in icons.ts is used only by the board's headings: delete it with its table once columnGlyph replaces it.
14. Docs: the "stripe down its edge" in docs/board/README.md, the comments on the stripe in card-display.ts and dialogs.css, the "Moved so far" list in docs/conventions/README.md, both histories, and a board decision saying why the stripe went.
15. Screenshots: the demo has no urgent card, subtask, assignee, shipped line or run line, so those would go unseen. Add an urgent card, a subtask and an assignee in stage-screenshots.sh, and take the before pictures with the same demo from a build made before the first look edit. Use --theme dark-and-light; the script's own default is dark and Mocha. Shoot the board, the filter dialog, a narrow row and the manager's boards. Say in the pull request which of the other lines were not seen.

<!-- comment 2027-01-01T13:09:34.895Z -->

Ship passed: The spec is ready to build from the card plus its spec check comment; nothing needs the person first. What a card says today stays where the mockup leaves it out (initials top right, with the agent as a chip), the priority stripe, subtask bar and lane fills go as approved, and the filter dialog only needs its rows done.

<!-- comment 2027-01-01T13:42:35.240Z -->

Built and opened as https://github.com/naeemba/dashboard/pull/893, with main merged in. pnpm check passes (9645 tests, typecheck, lint, readme).

All 15 points of the spec check are followed. Choices the person may overrule, listed in the pull request: initials circle plus an agent chip; the subtask chip has the Display menu's list icon; the comment chip is the number alone with a tooltip; the branch chip comes last; Add a column is a small + level with the headings. The guessed card height went from 220px to 150px, and the selection stays in sight down a column of 60 cards. Why the stripe went is board-decision-41.

Not seen, worth a look in review: the pull request status glyphs and their colours; the shipped and run lines from a real run (only staged by hand); a drag with the mouse; the + button's last 2px nudge, made after the pictures.

Before and after pictures, dark and light, are on the branch screenshots/v3-look-the-board-and-its-filter-dialog and in the pull request.

<!-- comment 2027-01-01T13:42:39.376Z -->

Doing passed: The board and its filter dialog are in the v3 look in pull request #893, and pnpm check passes with main merged in. Not seen: pull request status glyphs, shipped and run lines from a real run, and a mouse drag.

<!-- comment 2027-01-01T13:42:50.412Z -->

Pull request #893 opened: [Feature] Draw the board and its filter dialog in the v3 look https://github.com/naeemba/dashboard/pull/893

<!-- comment 2027-01-01T14:03:20.021Z -->

Review loop on #893: ready to merge. The review found no Must fix and four suggestions; all four are fixed, checked and resolved, and every CI check passes on 8ea31a614 (pnpm check too).

Fixed:
- 55a66fa8f: isWaitingColumn had no caller left once the subtask bar went, so it and its tests are deleted; three comments no longer name the old bar or stripe.
- b688e4540: the / key inside Search cards has the v3 look. Looked at in the demo app, dark and light.
- 8ea31a614: a pull request with checks running is yellow on a card, as in the manager's list.
- a13565fcf: the subtask count test has a Cancelled column after Done, so counting only the last column fails it.

Turned down by the review: a shorter type for baseIconButton (taste), and a longer Not seen list in the description (its states are listed here instead). No cards made.

Still not seen in the app: pull request status glyphs and colours on a card, the new yellow included; shipped and run lines from a real run; a mouse drag; the + button's last 2px nudge; a filter that is on, with its count and reset, and a filter switch turned on; the milestone and age chips; a card with an agent and no person. The Manager's boards pictures in the pull request still show the old / key.

<!-- comment 2027-01-01T14:03:25.335Z -->

Review passed: #893 is ready to merge: the review found no blockers, its four suggestions are fixed, and every check is green on 8ea31a614. Not seen in the app: pull request status glyphs on a card, real shipped and run lines, and a mouse drag.

<!-- comment 2027-01-01T14:21:35.446Z -->

Pull request #893 merged: [Feature] Draw the board and its filter dialog in the v3 look https://github.com/naeemba/dashboard/pull/893
