---
id: 8ca3c296-ffe9-4048-a322-bb911a4e67cc
title: "v3 look: app frame, side rail, status bar and pane headers"
column: Done
order: 865
priority: high
milestone: v3
parent: null
branch: v3-look-app-frame-side-rail-status-bar-and
pullRequest: 886
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T20:06:53.811Z
updatedAt: 2026-12-31T15:44:04.269Z
finishedAt: 2026-12-31T15:43:22.503Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Title row and project tabs, side rail, status bar
- 36px pane headers
- Terminal and worker panes: frames, folded panes, controls

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-31T14:12:19.361Z -->

Spec check. I read the card, #744's comments, the mockup pictures and linear-comparison.md, the conventions, app and panes docs, and the frame, rail and pane header code. No files changed.

**Only the owner can answer (asked now)**

1. Pane header. The mockup (5-worker-panes-dark.png) shows the state in words at the right ("Working, 2m", "Needs you", "Ready") and none of the changes, fold, close and grip buttons. The app has those buttons, and says the state only as a dot with a tooltip (`pane-header.ts`). The card asks for both the mockup and "the look only", so one builder adds the words and another does not.
2. Border of a pane that needs you. Today it is red, and green for a finished worker (panes-decision-11). In the mockup "Needs you" is orange text and the border stays grey. Followed to the letter, a worker waiting three panes away loses its red frame.

**The mockup is older than the app; the later decision wins**

3. The mockup has the views as names in the status bar and two round new-pane buttons. `docs/app/main-on-the-left-spec.md`, approved 2026-12-28 (13 to 15), moved the views to icons in the title row and made one + button. Keep both where they are and restyle them. Copying the picture would move the views back to the foot. The manager keeps its three buttons (27).
4. Main now stands beside every view, so there is no single panel round a project page as in the board picture. Main, each worker and the view beside main are each a rounded panel on `--base-frame`.

**Things the builder should know**

5. `TITLE_BAR_HEIGHT` (36) also places the mac's window buttons, once, when the window is made (`app-window.ts`). A different height under v3 leaves them off centre after the setting is turned on, so keep 36.
6. A see-through window: `html.v3 .sides` weighs the same as `html.see-through .sides` in `index.css`. A v3 background written later wins and hides the desktop. Exempt see-through.
7. The look turns over live: `applyAppearance` fits every pane again after the class changes. So the header is one markup for both looks, styled under `html.v3`, with `--frame-row` 36px only there. A header built per look stays old until the pane is reopened.
8. Not in any v3 look card still open: the terminal panel (`terminal-panel.css`) and the changes panel (`diff-panel.css`). Leave them out here and card them, or they are still in the old look when the rest is done.
9. The drawer's open panel is f45ec24a, though it shares its background with the rail (`.drawer`). Style `.drawer-tools` alone. The red dot on a plain status bar notice is f1e95c29.
10. The pull request also updates the "Moved so far" list in `docs/conventions/README.md`. `screenshot.mjs` already has `--look v3` and `--theme dark-and-light`; shoot with a worker open and one folded.

<!-- comment 2026-12-31T14:47:35.037Z -->

Spec check finished. The person answered both open questions (2026-12-31): go on, as suggested.
1. Pane header: keep the state dot and all of today's buttons (changes, fold, close, grip). Add the state in words ("Working", "Needs you"), without the minutes. In a narrow pane the word is the first thing to go.
2. Pane borders: keep the coloured borders, red for a pane waiting on you and green for a finished worker. This wins over the mockup's grey border.
The points settled in the earlier spec check comment still stand. No files changed.

<!-- comment 2026-12-31T14:47:46.221Z -->

Ship passed: The spec is ready to build. The person settled both open questions: the pane header keeps its dot and all buttons and gains the state word (no minutes, dropped first in a narrow pane), and the coloured pane borders stay. Build from the card plus its two spec check comments; where the mockup disagrees, the comments win.

<!-- comment 2026-12-31T15:11:57.458Z -->

Built and opened as https://github.com/naeemba/dashboard/pull/886 (commit 962823919). pnpm check passes on the branch; the branch is behind main but merges without conflicts.

New styles: src/renderer/app/frame-v3.css, all under html.v3. The header's word: headerWord in src/renderer/panes/pane-state.ts, tested. Both spec check comments were followed: title row stays 36px, views and + stay in the title row, dot and buttons stay, red and green borders stay, the word goes first in a narrow pane.

Setting off: panes, board, narrow and manager compared pixel by pixel, dark and light; only live data differed.

Not seen in the running app, worth a look in review: a see-through window (rules only read), a zoomed pane, the green border of a finished worker.

Left out, each has a card: manager section strip and foot (0100da78), open drawer panel (f45ec24a), terminal and changes panels (c165cec3). Dragging a tab over the open tab shows no drop line in either look; that was so before.

Screenshots are on the branch screenshots/v3-look-app-frame-side-rail-status-bar-and, with the machine's name blanked out of the shell prompts.

<!-- comment 2026-12-31T15:12:14.695Z -->

Doing passed: The app frame, rail, status bar and pane headers are in the v3 look behind appearance.v3, in pull request #886, with pnpm check passing and before and after screenshots. Not seen in the running app: a see-through window, a zoomed pane and a finished worker's green border.

<!-- comment 2026-12-31T15:12:24.601Z -->

Pull request #886 opened: App frame: draw the title row, rail, status bar and pane headers in v3 https://github.com/naeemba/dashboard/pull/886

<!-- comment 2026-12-31T15:42:31.316Z -->

Review loop on #886 finished: ready to merge, no must fix. Head is 581253019, all 7 CI checks pass, no conflicts, no open threads. `pnpm check`: 9595 passed, 3 skipped.

Fixed, two suggestions:
- `docs/drawer/README.md` names `frame-v3.css` for the rail in the v3 look (581253019).
- The description says a waiting tab keeps its pulsing red dot, but its name is no longer yellow and bold. It also now says what was seen and what was not.

See-through window, seen in a demo copy at opacity 0.7 over a test desktop on Linux, dark and light, panes and board. The desktop shows through in the same places as in the old look: panes, their headers and the gaps. Title row, side rail and status bar are solid in both looks. A zoomed pane is solid and covers the page. The finished worker's green border shows in dark and light; it was set by the app's own "done" mark on a plain terminal, not by a real worker finishing.

Pictures, in /home/sharp/.cache/dashboard-review-886/ (they show the machine's name): v3-dark-see-through-panes-green-border.png, v3-light-see-through-panes-green-border.png, v3-dark-see-through-board.png, v3-light-see-through-board.png, v3-dark-see-through-zoomed-worker.png, v3-light-see-through-zoomed-worker.png. The same names starting with old- are the old look.

Not checked: the person's own compositor and wallpaper, a mac or Windows window, the manager's three restyled new-pane buttons. The grey state word is faint over a bright desktop, about as faint as today's grey text.

Cards made, both Backlog: a83778c9 (a web page's square corners stick out over the browser panel's rounded ones, in the old look too), e94b1867 (map the v3 colour names in one place once every screen has moved).

<!-- comment 2026-12-31T15:42:36.776Z -->

Review passed: #886 is ready to merge: the review found no must fix, both suggestions are fixed, and CI passes. The see-through window, zoomed pane and green border were seen in a demo copy on Linux; the person still has to look and merge.

<!-- comment 2026-12-31T15:43:36.007Z -->

Pull request #886 merged: App frame: draw the title row, rail, status bar and pane headers in v3 https://github.com/naeemba/dashboard/pull/886

<!-- comment 2026-12-31T15:44:04.268Z -->

Pull request #886 merged: App frame: draw the title row, rail, status bar and pane headers in v3 https://github.com/naeemba/dashboard/pull/886
