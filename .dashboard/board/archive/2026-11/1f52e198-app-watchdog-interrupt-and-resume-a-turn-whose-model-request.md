---
id: 1f52e198-0ee7-4cb2-8f80-f7e314f58e3e
title: "App watchdog: interrupt and resume a turn whose model request has had no answer for 15 minutes"
column: Done
order: 421
priority: medium
parent: null
branch: app-watchdog-interrupt-and-resume-a-turn-wh
pullRequest: 501
createdAt: 2026-11-28T09:56:38.671Z
updatedAt: 2026-11-30T16:57:28.506Z
finishedAt: 2026-11-30T16:57:28.506Z
---

From card 17f24de6's finding: API_TIMEOUT_MS only bounds the headers wait, and the CLI's own watchdogs (300s stall, 361s no answer) already retry; the night's 00:23-02:35 hang sat below them (no retry recorded anywhere, VPN had no route to host). Wanted: when a session the app runs (worker pane or main) has sent a request and nothing came back for ~15 min, the app interrupts the turn and resumes it, reusing the resume path from card 2fc8d59f. See the comment on 17f24de6 for the test results.

<!-- comment 2026-11-30T03:38:13.023Z -->

Data point 2026-11-30: a pr-loop workflow agent in pane 2:1 (#488) went silent 58 min (last transcript write 04:50 local) while the workflow never notified; stopping it and resuming from its run id (resumeFromRunId) replayed the finished agents and restarted only the stalled one. A watchdog for workflow subagents could do the same automatically.

<!-- comment 2026-11-30T08:33:52.680Z -->

Data point 2026-11-30 ~07:33 local: all three dashboard workers went silent at the same minute, each waiting on a background task (pnpm check x2, a resumed Workflow); the tasks were gone (no process left, load 0.4) and no completion notice ever reached them, so they sat idle 4.5 h until main typed into each pane. A watchdog that checks a 'waiting on background task' pane whose task process no longer exists would catch this.

<!-- comment 2026-11-30T14:14:46.806Z -->

Shipped 2026-11-30 on the user's go. Cover all three stall kinds seen today (see the two earlier comments): a main or worker turn whose model request never answers; a Workflow subagent silent for an hour inside a review loop (resume from its run id replays finished agents); and a pane 'waiting on a background task' whose task process is gone and whose completion notice never came. Fit with what landed today: #490 (pausedOnlyOnCi), #491 (paused-on task names), #493/#499 (death notices), #497 (job queue: a job wait is not a stall). Quality bar: engineer it properly, every door, docs, no dead code, pnpm check green, list what only a hand check can prove. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T14:15:41.149Z -->

Overlap before starting: #497 (card 7d555cce, job queue) touches src/main/workers/session-requests.ts, session-request-ports.ts, dispatch.ts, src/shared/workers/worker-roster.ts and docs/workers/history.md, all on this card's path (stall clock, turn resume, pause reading). #499 (card 5c93eda5, dead agent notices) touches src/main/main.ts, docs/workers/README.md and history.md. Expect conflicts in session-requests.ts and the workers docs whichever lands second.

<!-- comment 2026-11-30T15:53:28.594Z -->

Pull request #501 opened: App watchdog: interrupt and resume a turn whose model request had no answer for 15 minutes https://github.com/naeemba/dashboard/pull/501

<!-- comment 2026-11-30T16:55:53.015Z -->

Review loop on #501: converged, ready to merge. 3 rounds, floor-addressed, 0 rejected. Fixes: 9f8ff9a6 (main stays paused on background work; main's pause forgotten when its session stops), 1f7772de (a requested stop of main calls off its waiting continue), 5ab5fdbf (docs nit: where that stop calls off the API-error wait). Final check accepted 5ab5fdbf. CI green on head 5ab5fdbf. No conflicts, nothing blocked on a person. Card's ask and design unchanged.

<!-- comment 2026-11-30T16:57:28.473Z -->

Pull request #501 merged: App watchdog: interrupt and resume a turn whose model request had no answer for 15 minutes https://github.com/naeemba/dashboard/pull/501
