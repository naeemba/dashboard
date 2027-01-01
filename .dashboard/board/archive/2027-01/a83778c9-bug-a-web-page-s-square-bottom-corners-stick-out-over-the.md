---
id: a83778c9-8f88-4843-918d-107fbc5f43f0
title: "[Bug] A web page's square bottom corners stick out over the browser panel's rounded corners"
column: Done
order: 883
priority: low
milestone: v3
parent: null
branch: bug-a-web-page-s-square-bottom-corners-stic
pullRequest: 904
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T15:28:53.983Z
updatedAt: 2027-01-01T17:15:47.679Z
finishedAt: 2027-01-01T17:15:47.679Z
---

- What happens: with a web page open in the browser view, the page's square bottom corners stick out over the rounded corners of the panel round it, and leave a gap in its border. It shows most with a light page on the dark theme. The page should stay inside the panel's border.
- How to see it: v3 look on, dark theme, open any light page in the browser view, and look at the panel's two bottom corners. The old look has it too, with a radius of 8px; in the v3 look of #886 the radius is 12px, so the gap is a little longer.
- Cause: the page is a native view, which CSS cannot clip.
- Simplest fix: square bottom corners on the browser view's panel only.
- Where: `.sides > .view:not(.view-terminals)` in `src/renderer/app/index.css`, and `--frame-radius` in `src/renderer/app/frame-v3.css` (from #886).
- Fits beside card f45ec24a, which draws the browser view's frame in the v3 look but does not name this.
- Found in: the review of https://github.com/naeemba/dashboard/pull/886

<!-- comment 2027-01-01T16:42:24.317Z -->

Pull request #902 (card f45ec24a) restyles the browser's address bar and tabs and is in review while this is built. Read its diff first and keep this change to the page's corners, so whichever lands second has little to merge.

<!-- comment 2027-01-01T16:43:33.446Z -->

Spec check, read against the code on d330467f9 and the diff of #902. Nothing was changed or run. It can be built: no question needs the person. What to know before building:

1. Out of date in the card: there is no old look and no v3 setting any more (#889), so there is one look to fix, with a 12px radius. `--frame-radius` is no longer set in frame-v3.css: it is in src/renderer/app/index.css, as `var(--radius-panel)`. Do not change it there, as main, the workers, the changes panel and the manager use it too.
2. The cause is right: the page is a WebContentsView (src/main/electron/browser-views.ts) laid on the box of `.browser-page`, which is the full width of the panel down to its bottom border.
3. The fix is one declaration, `border-bottom-left-radius` and `border-bottom-right-radius` at 0 for the browser's panel. Mind the selector: `.view.view-browser` in browser.css is weaker than `.sides > .view:not(.view-terminals)` in index.css, so a radius put there does nothing. `.sides > .view.view-browser` is as strong and would then depend on which stylesheet loads last; `.sides > .view.view-browser:not(.view-terminals)`, or a rule right after the shared one in index.css, wins.
4. Electron's `View.setBorderRadius` looks like another way, but it takes one radius for all four corners, so it would also round the page's top corners under the address bar. Keep to the square corners the card asks for.
5. Only the browser's panel: it is the only screen with a native view. The corners may stay square with no tab open too; a rule for that state is not needed.
6. #902 does not touch this rule or the panel's corners. It edits browser.css and other parts of index.css, so a small rule merges easily.
7. Checking: CSS has no test here (no DOM). Look at both bottom corners with a light page on the dark theme, with main beside the browser and with main collapsed. An agent's `browser_screenshot` draws the page alone, without the panel, and a picture of the window may not hold the native view, so say in the pull request what was really seen.

<!-- comment 2027-01-01T16:43:37.422Z -->

Ship passed: The spec can be built, with no question for the person: square bottom corners on the browser view's panel is a small CSS rule. The card's old look and the place of --frame-radius are out of date; the comment before this gives the current places and a selector that wins.

<!-- comment 2027-01-01T16:52:26.599Z -->

Pull request #904, commit 25778c471. A `.sides > .view.view-browser` rule in src/renderer/app/index.css, right after the shared panel rule, squares the bottom corners of the browser panel only. New test scripts/browser-panel-corners.test.mjs failed before and passes now; docs/browser/README.md has the reason.
Checks: pnpm check passed typecheck, lint and readme; 1 of 9,707 tests failed, a 60s timeout in runner-sandbox.test.ts, which passed alone (18 of 18). CI on #904 was not waited for.
Seen: in a demo instance with a light page on the default dark theme, both bottom corners keep their border, with main beside and with main collapsed (collapsed by script, not its key). Catppuccin Mocha was not shot. Pictures are in the pull request.
#902 has merged since; this branch does not have it, but git merges the two with no conflict. The two were not looked at together.
Left out: with main beside the browser the page still covers the 1px right border of the panel, a rounding bug in zoomedBounds, now card abbc9b51.

<!-- comment 2027-01-01T16:52:30.278Z -->

Doing passed: Pull request #904 squares the browser panel's bottom corners, so a web page no longer covers its border there; seen in a demo instance and covered by a new test. CI was not waited for, and a separate right-border bug is card abbc9b51.

<!-- comment 2027-01-01T16:52:37.712Z -->

Pull request #904 opened: [Fix] Keep the browser panel's border whole under a web page https://github.com/naeemba/dashboard/pull/904

<!-- comment 2027-01-01T17:15:11.262Z -->

Review loop on #904 finished: ready to merge at deba406fe, no conflicts with main, all 7 checks pass.
Review: no bugs, 0 Must fix, 2 suggestions, both fixed and resolved.
- e938e034f: the rule's selector is now .sides > .view.view-browser:not(.view-terminals), which wins wherever it stands, and its test is a short lookup of that rule (10 lines instead of 42).
- deba406fe: docs/browser/README.md no longer says this is the only panel with square bottom corners (the terminal panel has them too).
The pull request description was updated to match. Nothing was turned down and no cards were made.
CI: the windows job failed once on two board tests this change does not touch (a 60s timeout in board-files.test.ts, and synced: false in board-sync-git.test.ts) and passed when re-run on the same commit. The cause was not looked into.
Not seen on screen: the app after the selector change (the radius value is the same), this together with #902, Catppuccin Mocha, and main collapsed with its key.

<!-- comment 2027-01-01T17:15:15.053Z -->

Review passed: #904 is ready to merge: the review found no bugs, its two suggestions (a simpler test with a stronger selector, and a docs line) are fixed, and all checks pass. The windows job needed a second run after two unrelated board tests failed; the app was not looked at again after the selector change.

<!-- comment 2027-01-01T17:15:35.374Z -->

Pull request #904 merged: [Fix] Keep the browser panel's border whole under a web page https://github.com/naeemba/dashboard/pull/904
