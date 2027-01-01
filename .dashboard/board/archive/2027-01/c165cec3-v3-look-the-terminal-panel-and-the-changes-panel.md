---
id: c165cec3-0258-46ec-afe5-a9bf5178b1c5
title: "v3 look: the terminal panel and the changes panel"
column: Done
order: 868
priority: high
milestone: v3
parent: null
branch: v3-look-the-terminal-panel-and-the-changes
pullRequest: 890
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T14:50:00.885Z
updatedAt: 2027-01-01T13:07:06.814Z
finishedAt: 2027-01-01T13:06:51.376Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`, matching the app frame and pane headers of 8ca3c296. With the setting off they look exactly as today.

## Why

The spec check of 8ca3c296 found that no open v3 look card covers these two panels. Without this card they stay in the old look when the rest is done: you open the changes panel and it has the old style beside everything else.

## Screens

- Terminal panel: `src/renderer/panes/terminal-panel.css`, `terminal-panel.ts`
- Changes panel: `src/renderer/drawer/diff-panel.css`, `diff-panel.ts`

## Order

After 8ca3c296 is merged: it sets the shared colours and the header. The v3 look cards run one at a time, so never beside another one.

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- The mockup shows neither panel. Take the parts, tokens and spacing from it, and follow the look 8ca3c296 ships for the frame and headers.
- Behaviour, keys and buttons stay as they are; this card changes the look only.
- Before and after screenshots of both panels in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

## Done when

- Both panels match the new look in the dark and light themes and in a see-through window.
- Switching the look while the app is open changes both panels too.
- With the setting off, nothing changes.
- The before and after screenshots of both panels are in the pull request.

Found in: the first spec check comment on 8ca3c296, point 8.

<!-- comment 2026-12-31T15:22:27.484Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.

<!-- comment 2027-01-01T11:28:15.260Z -->

Spec check. I read the card, 8ca3c296 and d9a14654, both panels' code and styles, the frame's styles, the docs and the screenshot script. No files changed, nothing run in the app. Nothing needs an answer from the person. #886 and #889 are both on this branch, so the order is met.

Lines of the card that no longer hold (comment 1)
1. "Behind appearance.v3", "Switching the look while the app is open" and "With the setting off, nothing changes" are void: there is one look and no switch. Skip both checks. Changing the theme while the app is open must still recolour both panels.

Places two people would build differently; take these
2. Changes panel: today it is flush to the window's right edge with one dividing line. "Matching the app frame" means a rounded card on --base-frame like main and the workers: --frame-gap round it, --frame-line border, --frame-radius, and the border in --focus-color while it has the keyboard. Inset .diff-panel, not .diff-dock: the width's 70% cap is a share of the dock and of the page alike, and an inset dock makes the two differ. --changes-room then has to include the extra gap, or the last pane runs under the card. Look at a zoomed worker too: its right edge is placed by the same variable and would touch the card.
3. Terminal panel: it has no header (paneHeader is only for workers and main), so "pane headers" has nothing to apply to here. Do not add one: that is new content, and this card changes the look only. It stays a sheet across the window's foot, over the page.
4. See-through window: the terminal panel stays opaque (--background, never --layer-background; the comment in its stylesheet says why), or the panes under it show through the shell's text. The changes panel has no pane under it, so it can be clear as the worker cards are, with --layer-background. The file row that sticks over the scrolling diff must stay opaque, or code shows through the file's name.

Said about the code, and not the whole of it
5. Most of the changes panel's look is not in diff-panel.css. Its rows, key line, stuck file row, diff lines, hunks and comment boxes are styled in src/renderer/drawer/drawer.css, and built in diff-stack.ts and diff-viewer.ts. .drawer-row, .drawer-list, .drawer-keys, .drawer-empty, .doc-viewer-edit and .data-line are also Explorer's and the Files view's, which are card f45ec24a. Scope every change under .diff-panel, or Explorer turns half new. frame-v3.css shows the short way: set --text, --muted, --line, --hover and --tint to the base colours on .diff-panel.

Checks that do not work as written
6. Screenshots of the changes panel: the demo's projects are committed clean, so the panel opens empty and the picture shows nothing. Change a file in the demo first, for example by typing a command in the terminal panel that appends to src/cart.ts and adds a new file, then open the changes. Take the before pictures from a build made before the first edit.
7. See-through: screenshot.mjs has no option for it. Look at it once in a demo with "opacity" under 1 in its settings.json before it starts (a window made opaque cannot turn clear later), or say in the pull request that only the rules were read.

Also part of the change
8. The "Moved so far" list in docs/conventions/README.md gains both panels.

<!-- comment 2027-01-01T11:28:22.572Z -->

Ship passed: The spec is ready to build, with no question for the person. Build from the card plus both comments: one look only, the changes panel as a rounded card on the frame, no header added to the terminal panel, every shared drawer style scoped under .diff-panel, and a changed file made in the demo before the screenshots.

<!-- comment 2027-01-01T12:01:22.381Z -->

Built in #890 (commit 91597e212), only styles and one docs line; code in diff-panel.css, terminal-panel.css, frame-v3.css, index.css. Changes panel: a rounded card on the frame, every drawer override held to .diff-panel. Terminal panel: still an opaque sheet with no header, now with rounded top corners and the frame's border.
pnpm check passes; no test added (styles only, no DOM tests). Seen in the demo app: dark, light, dragging both panels, the 70% limit, a zoomed worker, a comment box, and 50% opacity. Before and after pictures are in the pull request.
Not seen: a long diff scrolled in a see-through window, and the theme changed by hand while the app is open apart from the screenshot script's own dark to light switch. The see-through pictures predate a last clean-up that moved repeated rules into frame-v3.css.
To judge by eye: a zoomed worker's top and bottom edges sit one gap outside the changes card's, as its zoom fills the page's height.

<!-- comment 2027-01-01T12:01:26.336Z -->

Doing passed: Both panels are in the v3 look in #890, styles only, with pnpm check passing and before and after pictures in dark and light. Not checked: a long diff scrolled in a see-through window.

<!-- comment 2027-01-01T12:01:33.911Z -->

Pull request #890 opened: [Feature] Draw the changes and terminal panels in the v3 look https://github.com/naeemba/dashboard/pull/890

<!-- comment 2027-01-01T12:30:01.725Z -->

Review loop on #890, head d0e11fc9d. Three comments posted, all fixed and checked, none turned down, no cards made.
Fixed: the terminal panel's edge was drawn twice, a grey line outside the blue focus border and one across the status bar (c541e2273, with a test); the missing line in docs/conventions/history.md (d0e11fc9d); hunk and comment styles that only the changes panel uses moved to their base rules in drawer.css (bd15034c8).
The dark and light after pictures of the terminal panel were retaken and the pull request's description corrected. CI passes.
Not seen in the app: the changes panel after bd15034c8 (read only), and a long diff scrolled in a see-through window. The see-through terminal picture still shows the old double edge.
For the person: whether both panels look right, and whether a zoomed worker may sit one gap outside the changes card's top and bottom edges, as its zoom fills the page's height.

<!-- comment 2027-01-01T12:30:08.599Z -->

Review passed: Pull request #890 is ready to merge once a person approves the look: the review's three comments are fixed and checked, and CI passes. Not seen in the app: a long diff scrolled in a see-through window, and the changes panel after its styles moved to drawer.css.

<!-- comment 2027-01-01T13:06:35.116Z -->

Pull request #890 merged: [Feature] Draw the changes and terminal panels in the v3 look https://github.com/naeemba/dashboard/pull/890

<!-- comment 2027-01-01T13:07:06.814Z -->

Pull request #890 merged: [Feature] Draw the changes and terminal panels in the v3 look https://github.com/naeemba/dashboard/pull/890
