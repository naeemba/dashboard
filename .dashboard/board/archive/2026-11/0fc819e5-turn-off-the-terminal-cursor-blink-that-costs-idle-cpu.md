---
id: 0fc819e5-7dd5-46b0-a5cf-246ac3f168cc
title: Turn off the terminal cursor blink that costs idle CPU
column: Done
order: 252
priority: low
parent: null
branch: turn-off-the-terminal-cursor-blink-that-cos
pullRequest: 312
updatedAt: 2026-11-16T12:30:11.023Z
finishedAt: 2026-11-16T12:30:11.023Z
---

Measured: focused terminal, nothing happening: renderer 3.7-5% CPU, ~70 style recalcs/s, +1% main, +1% GPU; 0.1% with xterm's animation off. Where: cursorBlink: true at src/renderer/app/page.ts:318; xterm DOM renderer blinks via CSS keyframes on background-color. Fix (small): cursorBlink off, or a setting defaulting off. Rerun: measure.mjs keys (last step). From profiling card dca04e6f, docs/performance/history.md 2026-11-02.

<!-- comment 2026-11-16T12:07:43.992Z -->

From main-dashboard: measure idle CPU before and after (for example top or pidstat on the renderer process, with a pane idle for 30s), and put the numbers in the PR. Keep a visible cursor. If blink is a user setting, keep it as an option and default it off. Tests must be Windows-safe. Do not bump the version.

<!-- comment 2026-11-16T12:17:07.640Z -->

Pull request #312 opened: Turn off the terminal cursor blink that costs idle CPU https://github.com/naeemba/dashboard/pull/312

<!-- comment 2026-11-16T12:29:41.094Z -->

Review loop on PR #312: converged, ready to merge. 1 round (floor-addressed): one low finding (keys idle step in measure.mjs was named for the cursor blink it missed) fixed in 9f56ec03; merge of main resolved a board-card conflict (8f811841). Nothing open, nothing blocked on a person. CI 5/5 passed on head 9f56ec03.

<!-- comment 2026-11-16T12:30:10.993Z -->

Pull request #312 merged: Turn off the terminal cursor blink that costs idle CPU https://github.com/naeemba/dashboard/pull/312
