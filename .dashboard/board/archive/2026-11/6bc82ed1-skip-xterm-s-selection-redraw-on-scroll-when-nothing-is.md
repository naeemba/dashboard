---
id: 6bc82ed1-40f3-491a-b1fd-e415d264f3c5
title: Skip xterm's selection redraw on scroll when nothing is selected
column: Done
order: 645
priority: low
parent: null
branch: skip-xterm-s-selection-redraw-on-scroll-whe
pullRequest: 313
createdAt: 2026-11-02T01:02:00.310Z
updatedAt: 2026-11-16T15:06:51.501Z
finishedAt: 2026-11-16T15:06:51.501Z
---

Left over from PR #179. On a shown terminal, every scroll asks the selection to redraw and the DOM renderer rebuilds every row, even with no selection. Skipping it when nothing is selected should cut shown renderer CPU while panes stream. Build on src/renderer/panes/paused-selection.ts; measure with docs/performance/ tooling before and after.

<!-- comment 2026-11-16T12:18:48.132Z -->

From main-dashboard: measure before and after (CPU or frame time, or switch latency for the tab card), and put the numbers in the PR. Fix it at the root. Tests must be Windows-safe. Do not bump the version.

<!-- comment 2026-11-16T12:47:07.550Z -->

Pull request #313 opened: Skip a shown terminal's selection redraw when nothing is selected https://github.com/naeemba/dashboard/pull/313

<!-- comment 2026-11-16T12:48:29.129Z -->

PR #313. paused-selection.ts now also skips a shown terminal's selection redraw when there was no selection and still is none. measure.mjs streams 200, 3 runs each: renderer CPU with alpha shown 22.9/26.1/26.5% -> 20.2/21.9/23.8% (median 26.1 -> 21.9); spreads overlap. Numbers in docs/performance/history.md.

<!-- comment 2026-11-16T15:06:06.247Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed): 3 low/nit findings posted, all 3 fixed in 384ac0c3 (comment and docs wording on what a silent xterm rename costs, selection redraw wrapper restructured, docs spacing/wrapping). Main merged in to clear a board-card conflict (45692795). Nothing open, nothing blocked on a person. CI: 5/5 checks passed on head 384ac0c3. The final fix commit had no re-review after it.

<!-- comment 2026-11-16T15:06:51.483Z -->

Pull request #313 merged: Skip a shown terminal's selection redraw when nothing is selected https://github.com/naeemba/dashboard/pull/313
