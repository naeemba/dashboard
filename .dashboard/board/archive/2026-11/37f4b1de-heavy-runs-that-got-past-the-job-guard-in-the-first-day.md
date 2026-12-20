---
id: 37f4b1de-d7e1-41dc-a3b9-fbbd263751e8
title: Heavy runs that got past the job guard in the first day
column: Done
order: 427
priority: medium
parent: null
branch: heavy-runs-that-got-past-the-job-guard-in-t
pullRequest: 507
createdAt: 2026-11-30T20:46:29.857Z
updatedAt: 2026-11-30T22:08:25.576Z
finishedAt: 2026-11-30T22:08:25.576Z
---

Measured 2026-12-01 over 94 session logs since the v2.63.0 restart: 50 job registrations, 14 refusals redirected to job run, 34/34 job results delivered, max 2 jobs at once, median wait 12 s (max 230 s). But some full runs ran directly in agent panes and were not refused: 'npm run type-check -w crm-backend' (workspace flag; a full backend tsc, then 'npx jest --maxWorkers=2 <3 folders>'), 'timeout 900 npx vitest run <3 feature folders>' (timeout prefix), and multi-folder vitest/jest runs. Ask: check each against runsHeavy/startsHeavyRun and fix the predicate where a full suite or typecheck slips through (npm/pnpm workspace flags -w/--workspace/--filter, wrapper prefixes timeout/nice/env/time, and decide with a stated rule whether several folders count as targeted). Routing aid, not a security boundary (jobs-decision-7): fix honest misses seen in real use, nothing adversarial. Tests from these exact commands. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T21:22:26.052Z -->

Pull request #507 opened: Read a workspace flag's value and several folders as a heavy run https://github.com/naeemba/dashboard/pull/507

<!-- comment 2026-11-30T22:06:57.671Z -->

Review loop converged, ready to merge. 4 rounds, 8 findings addressed, 0 rejected, commits 243fb265 f4139226 a7ff3946 9bc89bef 8d058bbd. Fixes: one place now finds where a package manager's own options end, for every reader (yarn workspace included); options between run and the script are the manager's; pnpm -r reads as --recursive and bun -r stays --preload, with a refusal row for it. CI green on 8d058bbd after the windows job was rerun (its first run hit an expired-JWT download error from GitHub's CDN). Step 1 printed: was ready. Nothing open.

<!-- comment 2026-11-30T22:08:25.541Z -->

Pull request #507 merged: Read a workspace flag's value and several folders as a heavy run https://github.com/naeemba/dashboard/pull/507
