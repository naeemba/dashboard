---
id: 17d94799-9b0d-45b5-a34e-743faa6ec5d0
title: screenshot.mjs refuses while another worktree's demo instance holds ports 9433/9434
column: Todo
order: 9
priority: medium
parent: null
createdAt: 2026-12-23T00:03:13.519Z
updatedAt: 2026-12-23T00:03:13.520Z
---

2026-12-23: with several workers at once (performance review in 2:1, #727 in 2:2, #728 in 2:5), scripts/performance/screenshot.mjs refused in two of them because another worktree's demo instance held ports 9433/9434, so #727 and #728 opened with no screenshots of a UI change. Want: each run picks free ports (or ports derived from its worktree), so parallel workers can each take screenshots; the docs/workflow screenshots section updated.
