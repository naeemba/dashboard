---
id: 6d76d3b7-fc38-48e8-9e0e-34c86b714c57
title: Workers use the app's browser even when a project's own docs or brief say Claude in Chrome
column: Done
order: 412
priority: medium
parent: null
branch: workers-use-the-app-s-browser-even-when-a-p
pullRequest: 492
createdAt: 2026-11-29T20:48:10.994Z
updatedAt: 2026-11-30T10:56:35.691Z
finishedAt: 2026-11-30T10:56:35.691Z
---

Found in the 2.62.0 retro (2026-11-30). Both job-search workers (search boards, LinkedIn) made ~175 Claude in Chrome calls and no browser_* call: main reused old brief files (output/.brief-search2-*.txt: 'In Claude in Chrome, use the Linux browser (deviceId ...)') and the project's modes/_custom.md names Claude in Chrome. Cost: two 45 s CDP timeouts, lost refs, ~6 min improvising a way to get harvested rows out of the tab (browser eval saving to a file is that). The browser rule today reaches a worker only through the MCP server's blurb. Ask: put the browser rule where a worker's own system prompt carries it, and have pane start/ship warn main when a brief names Claude in Chrome or Playwright; keep the exception for a page that needs the person's own Chrome profile. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T10:01:14.762Z -->

Pull request #492 opened: Workers use the app's browser even when a brief or the project's docs say Claude in Chrome https://github.com/naeemba/dashboard/pull/492

<!-- comment 2026-11-30T10:55:54.941Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed). It fixed 2 wording nits: the warning text in browser-brief.ts, and 'never' became 'rather than' in main's prompt in dispatch.ts (24f83da5, 2387293d). The final check accepted both. Nothing left open, no conflict with main, CI passed on the head commit.

<!-- comment 2026-11-30T10:56:35.665Z -->

Pull request #492 merged: Workers use the app's browser even when a brief or the project's docs say Claude in Chrome https://github.com/naeemba/dashboard/pull/492
