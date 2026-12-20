---
id: a499dbe8-1c91-435e-a99b-d851820cdb98
title: Port ranges are leased per pane, not derived from its place
column: Done
order: 416
priority: medium
parent: null
createdAt: 2026-11-30T11:47:28.225Z
updatedAt: 2026-11-30T14:00:46.942Z
finishedAt: 2026-11-30T14:00:46.942Z
---

Follow-up to a68027aa / PR #495 (2026-11-30). #495 derived each pane's 10-port range from its place, which (a) lets a shell kept through an app restart keep an old range while a new pane at that place gets the same one, (b) gives the manager page and panes past 48 no range, (c) collides with a second app instance. Ask: the first free 10-port range from 20000 up is leased to the pane id for the pane's life, recorded where the pane host keeps its shells so a kept shell keeps its lease and new panes skip it, released when the pane goes; every pane including the manager's gets one; a full table answers no range, never an overlap. Tests: allocate, keep across restart, release, exhaustion. Worked inside #495 by the a68027aa worker; moved Done when #495 merges. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T14:00:39.677Z -->

Done in PR #495, merged.
