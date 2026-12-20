---
id: b1a5f574-d7b3-4d33-88d4-8061dd2a1416
title: Move wholePath to src/main/app/whole-path.ts
column: Done
order: 397
priority: low
parent: null
branch: move-wholepath-to-src-main-app-whole-path-t
pullRequest: 480
createdAt: 2026-11-28T21:38:04.289Z
updatedAt: 2026-11-29T03:20:37.307Z
finishedAt: 2026-11-29T03:20:37.307Z
---

Whole-app review 2026-11-29.
Problem: wholePath (the ~ and absolute-path rule, nvim/file-open.ts:15-19) is imported from '../nvim/file-open' by five non-nvim modules: app/projects.ts:6, projects/project-named.ts:2, project-cli.ts:4, projects-file.ts:6, browser/browser-cli.ts:3. Those imports also pull in panes/shell-directory-lookup. Its own comment lists the non-nvim users. Its test cases live in nvim/file-open.test.ts (plus projects-first.test.ts). The renderer already has src/renderer/app/whole-path.ts citing it.
What happens: someone changing how a pane's printed path resolves edits wholePath (say to accept `~user/`) and silently changes what projects.yaml paths and the folder picker accept.
Root fix: move wholePath to src/main/app/whole-path.ts with its cases moved from file-open.test.ts into whole-path.test.ts; point file-open.ts and the five importers at it.
Deleted: wholePath from file-open.ts.
Guard: the moved whole-path.test.ts cases; typecheck for the imports.
Files: src/main/nvim/file-open.ts, src/main/nvim/file-open.test.ts, src/main/app/projects.ts, src/main/projects/project-named.ts, src/main/projects/project-cli.ts, src/main/projects/projects-file.ts, src/main/browser/browser-cli.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T03:10:13.296Z -->

Pull request #480 opened: Move wholePath to src/main/app/whole-path.ts https://github.com/naeemba/dashboard/pull/480

<!-- comment 2026-11-29T03:20:20.123Z -->

Review loop: converged, ready to merge. 1 round, 1 low finding fixed in 70021ca1: the whole-path.test.ts guard regex now also catches startsWith('~') and slice(0, 2) === '~/' readings of a path. Nothing rejected, nothing blocked on a person, no conflicts with main. CI passed on the head commit. Step 1 printed 'was ready', so the PR is marked ready again.

<!-- comment 2026-11-29T03:20:37.241Z -->

Pull request #480 merged: Move wholePath to src/main/app/whole-path.ts https://github.com/naeemba/dashboard/pull/480
