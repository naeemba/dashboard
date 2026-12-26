---
id: 8b161147-e425-483a-887e-a46db948ebc6
title: "Board cards are laid out whether on screen or not: arriving on a board freezes, and the drawer or a window resize relayouts every hidden board"
column: Done
order: 790
priority: high
parent: null
branch: board-cards-are-laid-out-whether-on-screen
pullRequest: 796
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-23T00:45:58.318Z
updatedAt: 2026-12-25T23:03:43.869Z
finishedAt: 2026-12-25T23:03:43.869Z
---

Performance review 2026-12-23 (v2.84.1 build 0272c4bc, includes #725), demo instance, headless weston with a fake seat, 712-card board in each of 5 projects (644 cards in Done), 4 workers streaming 200 lines/s on alpha.

**Cause.** Every `.board-card` is laid out, on screen or not. A project board draws 711 cards; the manager's stacked board draws 3,555. A hidden page or view is only `visibility: hidden` plus a translate (`src/renderer/app/index.css:105`), so boards on other pages stay in style and layout too. Two symptoms:

1. **Arriving on a board** (Ctrl+B, a tab switch to a page in board mode, the manager's board): `board-view.ts` `render()` rebuilds every card, then `scrollIntoView` (line 623) forces layout of all of them. The JS takes ~30 ms; the layout is the rest.
   - Project board: a 330–500 ms long task on every arrival, after the first paint.
   - Manager board: 1.7–4.1 s long tasks.
2. **Anything that changes the page width** (drawer open/close, window resize, `applyAppearance`) calls `fitAllPages`. Each xterm `fit()` reads `getComputedStyle` (FitAddon `proposeDimensions`), which forces a recalc and relayout of every laid-out board.
   - Drawer toggle with only alpha's panes: 56–104 ms.
   - With 4 project boards open elsewhere: 488–1,040 ms. Profile: 1.87 s of 2.12 s busy in `getPropertyValue` under `fit`.
   - With the manager's board drawn, then left: 1.3–2.9 s per toggle, and the renderer grows by about 1.1 GB each time (519 → 1,627 MB after one toggle; a GC brings it back only to 639–760 MB). Two or three quick toggles reach 2.5–3.4 GB. The kernel OOM-killed the demo renderer twice at the 4 GB cgroup cap. The first review run's demo died the same way, in its drawer scenario.
   - Fitting only the active page (`fitAllPages` patched to one page) changed nothing (488–1,040 ms). The cost is the boards, not the other pages' panes.

**Confirmed, by injecting CSS in the demo, then removing it:**

| | without | with `.board-card { content-visibility: auto; contain-intrinsic-size: auto 64px }` |
|---|---|---|
| Project board arrival, long tasks | 365–500 ms | none |
| Manager board arrival, long tasks | 1,690–4,124 ms | ≤141 ms |
| Drawer, 5 project boards + manager board drawn | 1 toggle → renderer killed at 2.5 GB | 72–96 ms, steady 700 MB |
| Drawer, manager board drawn | 1.3–2.9 s | 64–72 ms, no growth |

`.view-board[hidden], .page[hidden] .view-board { display: none }` also fixes the drawer: 32–40 ms, renderer 478 → 169 MB. It does nothing for an arrival.

**Fix (small).** In `src/renderer/board/board.css`, put `content-visibility: auto` and `contain-intrinsic-size: auto <card height>` on `.board-card`. Also `display: none` for a board view that is hidden or on a hidden page: it holds no terminal that needs measuring, unlike the views index.css:99–104 keeps laid out. Check by hand that selection scrolling (`scrollIntoView`) and drag and drop still land on the right card, since an off-screen card's size is an estimate until it is drawn.

**Follow-up, not measured as costly.** Every arrival re-reads the board (712 files, 1.5 MB over IPC, ~14 ms in main) and rebuilds every card even when nothing changed. The manager's `board:peek` moves 15 MB per 20 s while idle (132 ms of main).

<!-- comment 2026-12-25T22:17:33.648Z -->

Pull request #796 opened: Lay out only the board cards on screen https://github.com/naeemba/dashboard/pull/796

<!-- comment 2026-12-25T23:02:30.352Z -->

Review loop on #796 converged, ready to merge: 1 round, 2 nits (stale comments and docs) fixed in e01e906ee and c92f0bf3d, nothing open, no conflict with main, CI green on c92f0bf3d.

<!-- comment 2026-12-25T23:03:43.784Z -->

Pull request #796 merged: Lay out only the board cards on screen https://github.com/naeemba/dashboard/pull/796
