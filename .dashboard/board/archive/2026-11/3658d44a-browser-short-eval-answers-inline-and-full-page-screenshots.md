---
id: 3658d44a-f349-470b-bb23-4b1b409ccfe8
title: "Browser: short eval answers inline, and full-page screenshots that capture the whole page"
column: Done
order: 364
priority: medium
parent: null
branch: browser-short-eval-answers-inline-and-full
pullRequest: 442
createdAt: 2026-11-28T18:46:38.890Z
updatedAt: 2026-11-28T20:22:31.467Z
finishedAt: 2026-11-28T20:22:31.467Z
---

Retro 2026-11-28: browser eval always answers 'tab N's script answered K characters: <file>' (src/main/browser/browser-page.ts:256), so every eval costs a second call, and piping that line into cat failed. Read the browser docs' decision on this first; then answer short results inline (a size limit) and the file only past it, for both the command and the MCP browser_eval tool. Also: screenshot --full gave only the first screen on a kamandsystem page (session 041654c9), and resize refuses above 4000. Find why full capture stops at the viewport.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T20:06:17.389Z -->

Pull request #442 opened: Browser: short eval answers inline, and full screenshots of a page still loading https://github.com/naeemba/dashboard/pull/442

<!-- comment 2026-11-28T20:21:32.316Z -->

Review loop on #442: converged, ready to merge. 1 round, ending floor-addressed. 2 low/nit threads (README wording 'saved' to 'written' for printed short eval answers; the browser_eval MCP test now checks the answer is not a picture) fixed in bee248af and 4ccb1b7a, and the final check accepted both. No conflicts, nothing blocked on a person. CI passed on the head commit. The round did not change the card's scope or design.

<!-- comment 2026-11-28T20:22:31.446Z -->

Pull request #442 merged: Browser: short eval answers inline, and full screenshots of a page still loading https://github.com/naeemba/dashboard/pull/442
