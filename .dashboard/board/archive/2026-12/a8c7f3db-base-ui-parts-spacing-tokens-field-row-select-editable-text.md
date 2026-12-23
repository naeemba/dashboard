---
id: a8c7f3db-8030-44a8-a82e-80972ed73f93
title: "Base UI parts: spacing tokens, field row, select, editable text, chip, button"
column: Done
order: 748
priority: high
milestone: v3/alpha
parent: null
branch: base-ui-parts-spacing-tokens-field-row-sele
pullRequest: 744
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T19:19:33.080Z
updatedAt: 2026-12-23T20:29:12.893Z
finishedAt: 2026-12-23T20:29:12.893Z
---

The owner on 2026-12-23, looking at the card window: "elements are stuck together, with no padding … the colors, the behavior … there is no soul, just action and working". The app has no base components. Every screen builds its own inputs, lists and field rows by hand (about 9 files create an `<input>` themselves), and the CSS has no spacing, radius or type-size scale, only colour tokens (`theme-tokens.ts`).

## Build

- **Tokens:** spacing, radius, type size and weight, and elevation for popups, beside the colour tokens, in light and dark.
- **Base parts:** each gets padding and rest, hover, focus (keyboard), editing and disabled states, and stays keyboard-first (conventions-rule-1).
  - field row: label and value, showing on hover that it can be edited
  - select: a styled menu built on `anchored-popup.ts`, not a second popup
  - editable text: one line and multi-line
  - chip
  - button and icon button
- **Look:** quiet colours and dense but well-padded rows, with Linear as the reference (the owner's pick unless they say otherwise).

## First, before any code

Make a mockup screenshot of the card window and its Column menu as they would look on these parts. Post it on the card and stop for the owner's approval. This is about look and feel, so a mockup they haven't seen must not become code.

## Scope

Only the parts and tokens, with a demo of them. The card window moves onto them in the next card ("Card window redone on the base parts"). Other screens move later, a card each.

Docs: a new section in `docs/conventions/` (or the feature the parts land in) saying which part to use for what, so later screens reuse them.

<!-- comment 2026-12-23T19:21:53.106Z -->

The owner decided on 2026-12-23: Linear (linear.app) is the reference look. The scope is the whole app, which is why this sits in v3; it is not limited to the board. So the mockup covers the main screens, not only the card window: board, card window with a menu open, settings, a worker pane's chrome, the manager. Approve that mockup first. The card window then moves in bdc78d58 and the field visibility comes in 73983fd0. At the end, list the other screens still to move, one line each, so main can card them under v3/alpha.

<!-- comment 2026-12-23T19:27:23.796Z -->

Mockup ready, waiting for the owner's approval. No app code is written. The pictures are a standalone page with demo data, drawn in the app's own Default and GitHub Light colours.

All ten pictures: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup

- Card window today: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/0-card-window-today.png
- Board: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/1-board-dark.png (light: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/8-board-light.png)
- Card window: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/2-card-window-dark.png
- Card window, Column menu open: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/3-card-window-column-menu-dark.png (light: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/9-card-window-column-menu-light.png)
- Settings: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/4-settings-dark.png
- Worker panes: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/5-worker-panes-dark.png
- Manager: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/6-manager-dark.png
- Every part in every state, and the token scales, both themes: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/7-parts-and-tokens-both-themes.png

Four choices in it change more than spacing, so say yes or no to each:
1. Priority on a board card becomes small bars, with only urgent in colour. Today it is a coloured stripe down the card's edge, which is easier to spot from across the board.
2. The card window puts its fields in a column on the right, with title, description, subtasks and comments on the left. Today the fields sit above the description.
3. The page is one rounded panel on a darker frame, and the title bar, side rail and status bar lose their dividing lines.
4. Each pane gets a 32px header with its name, card and state. Today the name sits in an 18px frame row, so a terminal pane loses about one line of text.

<!-- comment 2026-12-23T19:39:03.668Z -->

Second revision of the mockup, redrawn from measurements of Linear. Waiting for the owner. No app code is written, and none of the four choices is taken as approved.

Pictures, same names as before (the first revision is one commit back on the branch): https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
New: 10-card-window-light.png and 11-settings-light.png.
Every measurement, and where the first revision drifted: https://github.com/naeemba/dashboard/blob/screenshots/base-parts-mockup/linear-comparison.md

The four choices, as Linear does them:
1. Priority marks: three small grey bars, dim for the missing ones; only urgent has colour, an orange-red square. No stripe. Columns get Linear's status circle, which fills as work moves on.
2. Card window: title, text, subtasks and activity on the left; on the right, properties as icon and value with no label. An unset one says so in grey. The worker sits under the person.
3. App frame: one panel with a 12px corner and a faint line, on a frame only slightly darker. Navigation is grey; only the current item is bright. Linear has no bottom bar; the mockup keeps ours.
4. Pane header: Linear's is 48px with the title and no line under it. The mockup uses 36px, because panes stack here. Model, mode and usage move inside the message box.

Three things in the pictures are new behaviour or parts, not only looks: number keys in the menu, a menu head you type in to filter, and an on/off switch in settings.

<!-- comment 2026-12-23T19:47:58.521Z -->

The owner approved the second mockup on 2026-12-23, with all six points: priority bars, unlabelled properties column, app frame, 36px pane header, a near-black theme as v3's default, and labelled toolbar buttons with a Display button that will hold field visibility. The new look ships behind an appearance.v3 setting, off by default, which this card adds.

<!-- comment 2026-12-23T20:06:10.184Z -->

Pull request #744 opened: Base parts and tokens for the v3 look, behind appearance.v3 https://github.com/naeemba/dashboard/pull/744

<!-- comment 2026-12-23T20:06:13.617Z -->

Mockup toolbar updated as approved: Search cards, Own order and Filter keep their labels, beside a labelled Display button that will hold field visibility (73983fd0). The eight pictures showing the board are redrawn under the same names on the branch screenshots/base-parts-mockup. The parts, tokens, Near Black theme and appearance.v3 setting are built; docs/conventions/README.md says which part to use for what.

<!-- comment 2026-12-23T20:28:06.824Z -->

Review loop on #744 converged, ready to merge: 2 rounds, 8 findings fixed, 0 rejected, CI green on 98a54c6b3. No round changed what the card asked for. Still missing: the list of other screens to move that comment #1 asked for is not on the card or in the pull request.

<!-- comment 2026-12-23T20:29:12.749Z -->

Pull request #744 merged: Base parts and tokens for the v3 look, behind appearance.v3 https://github.com/naeemba/dashboard/pull/744
