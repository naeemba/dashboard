---
id: f45ec24a-a015-4249-84e8-f6361c248eaa
title: "v3 look: drawer, browser, notes and nvim frame"
column: Done
order: 881
priority: low
milestone: v3
parent: null
branch: v3-look-drawer-browser-notes-and-nvim-frame
pullRequest: 902
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T20:07:40.340Z
updatedAt: 2027-01-01T16:48:44.595Z
finishedAt: 2027-01-01T16:48:44.595Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Drawer: Explorer, Files view, document and data viewers
- Browser view: address bar and tabs
- Notes, and the nvim view's frame

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-31T15:22:50.714Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.

<!-- comment 2027-01-01T15:41:54.207Z -->

Spec check, read against the code on c0c3ddece. Nothing was changed or run. It can be built: no question needs the person first. What to know before building:

1. The mockup does not draw any of these screens. Its pictures are the card window, board, settings, worker panes, manager and the parts. Take the tokens, the parts and linear-comparison.md, and the moved screens as models (diff-panel.css from #890, the manager from #896). The person judges the look on the pull request's pictures.
2. Part of the work is already on main; do not build it again. The rounded panel and focus border round nvim, notes, browser and Files is `.sides > .view:not(.view-terminals)` in index.css, with its radius and colours from #886. The rail is in frame-v3.css. The rendered markdown page is doc-viewer.css, already on the base tokens. The nvim pane has no header (page.ts gives one to workers only), so its frame may need nothing: look at it, and say so in the pull request instead of inventing something.
3. The card names Explorer only, but the drawer has three tools: Explorer, Sessions and Memory (DRAWER_TOOLS). They share .drawer-row, .drawer-heading and .drawer-empty. Move all three, or Sessions and Memory end up half restyled.
4. Shared styles reach screens that have moved. The changes panel uses .drawer-row, .doc-viewer-edit, .data-line and the .diff-* rules in drawer.css, and the Files tabs are the browser's .browser-tab. Check the changes panel after the change too.
5. "Uses the base parts" against "keys stay as they are": the tab rows of the browser and Files are one Tab stop walked with the arrows, and the browser's tabs act on mouse down and up on purpose (the comment in browser-view.ts draw()). Turning each tab into a button part adds Tab stops and loses clicks when the row redraws. Give the tabs the look by style. Back, forward and reload must stay out of the Tab order, and the address box keeps its own keys: Enter goes, Escape restores the address.
6. Notes has two pages, the text and the handwriting (ink-view). The card says only Notes: move the strip of the handwriting page as well. Leave the ink and its colours alone, they are saved in the file.
7. Screenshots: screenshot.mjs has no browser or nvim state ready, each is reached by keys. The web page is a native view over the window, so the picture of the window may not hold it; the address bar and tabs are what this card needs to show. Use --theme dark-and-light, and take the "before" from a build without the change.
8. Not in this card: a83778c9 (a web page's square corners over the rounded panel) and e94b1867 (the colour names mapped in one place, which waits for this one).

The lines about appearance.v3 and the setting being off are void, as comment #1 says. d9a14654, which this card waited for, is merged (#889).

<!-- comment 2027-01-01T15:41:58.920Z -->

Ship passed: The spec can be built, with no question for the person. The mockup draws none of these screens, and the nvim frame, the rail and the markdown page are largely done already; the comment before this lists what to move, what to leave and which shared styles to check.

<!-- comment 2027-01-01T16:29:24.763Z -->

Built in c3fc38409, pull request https://github.com/naeemba/dashboard/pull/902. Severity: human review needed, the look is for the person to judge.
Moved: drawer (Explorer, Sessions, Memory), Files view and viewers, browser address bar and tabs, notes with the handwriting strip. Nvim's frame was mostly done; it only gained 6px because the rounded corner cut the first letter.
On purpose: the browser and Files tabs are restyled by CSS only, as base buttons would add Tab stops; back, forward and reload are base buttons out of the Tab order, and lose their tooltip while greyed out; the ink keeps the theme's own colour.
Also: the drawer's width is measured with its new border (drawer-edge.ts), the text boxes share one rule, and the screenshot demo has sessions and a changed branch.
Seen: pnpm check passes (9678 tests, 3 skipped). 28 before and after pairs, dark and light, are in the pull request; the changes panel is almost unchanged.
Not checked: PDF viewer, settings search box, dragging the drawer's edge, a see-through window.
Left out: a83778c9 and e94b1867.

<!-- comment 2027-01-01T16:29:31.166Z -->

Doing passed: The drawer, Files, browser, notes and nvim frame are in the v3 look: https://github.com/naeemba/dashboard/pull/902, with before and after pictures in dark and light. pnpm check passes; the look needs a person's review, and the PDF viewer, settings search box, dragging the drawer's edge and a see-through window were not checked.

<!-- comment 2027-01-01T16:29:38.536Z -->

Pull request #902 opened: [Feature] Draw the drawer, files, browser and notes in the v3 look https://github.com/naeemba/dashboard/pull/902

<!-- comment 2027-01-01T16:48:08.484Z -->

Review loop on #902: ready to merge at 6b40a9e46, no conflicts with main, all CI checks pass (windows too).
Found: 0 must fix, 3 suggestions, all fixed and checked:
- 8d30a6d50: the browser README no longer promises a tooltip on greyed out back, forward and reload.
- 0567a588e: the hint text colour of the text boxes is one rule in dialogs.css. This also changes quick open, the picker, prompts and the card filter to the look's muted grey.
- 6b40a9e46: letters matched by Explorer's filter have the same weight as in quick open.
Nobody opened the app or retook pictures after these fixes: the pull request's filtered Explorer pictures still show the heavier letters.
Dropped: deleting browser-view.test.ts (it guards the Tab order this card asks for), the demo sessions helper (taste), a comment that repeats its selector (harmless).
For the person: judge the look from the pictures. Still not checked by hand: PDF viewer, settings search box, dragging the drawer's edge, a see-through window.
No new cards.

<!-- comment 2027-01-01T16:48:12.596Z -->

Review passed: #902 is ready to merge: three small review suggestions fixed and checked, CI passes. The person still has to judge the look; the PDF viewer, settings search box, dragging the drawer's edge and a see-through window were not checked by hand.

<!-- comment 2027-01-01T16:48:37.199Z -->

Pull request #902 merged: [Feature] Draw the drawer, files, browser and notes in the v3 look https://github.com/naeemba/dashboard/pull/902
