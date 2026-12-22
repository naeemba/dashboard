---
id: 058a82c0-0a75-4270-90aa-174220fb1bf8
title: Main is told when a review starts, and what holds one that has not
column: Done
order: 16.691542288557216
priority: high
parent: null
branch: main-is-told-when-a-review-starts-and-what
pullRequest: 491
createdAt: 2026-11-29T20:47:37.322Z
updatedAt: 2026-11-30T09:39:25.228Z
finishedAt: 2026-11-30T09:39:25.228Z
---

Found in the 2.62.0 retro (2026-11-30). kamandsystem: main spent about six wakeups polling for a 'Review loop started.' comment (10:17, 10:29, 19:13, 19:18). PR #91's review was held because the worker left the dev server it started for a browser check running, so its pane stayed 'paused, waiting on 1 background task' and agentWorksIn (src/main/ship/review-flow.ts) counts that as working; board_review answered only 'the agent on "Pricing configurator..." is still working' and main had to pane_send the worker to kill it. Ask: (1) the app tells the card's main when it starts a review, and when it holds one, why; (2) the refusal and pane status/list name the background task a paused pane waits on (e.g. 'waiting on: pnpm dev'); (3) work-card and dashboard-browser skills say to stop any server you started before you report. Then drop the system prompt's instruction to main to poll for a review start, in the same change. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T00:00:13.144Z -->

Overlap: card c9acdb76 "Stall warning: no 'paused 30 minutes' for a worker waiting on CI" (Doing, branch stall-warning-no-paused-30-minutes-for-a-wo, no commits yet). Part (2) here makes the Stop hook's background_tasks carry each task's command/description instead of a count (StopWaiting in src/shared/workers/worker-roster.ts, stopWaiting/stopInputArguments and the --background flag parse in src/main/workers/session-cli.ts, waitingText in session-lines.ts and session-requests.ts). That card needs the same thing to tell a `pr wait` task from any other, and will touch stop-notices.ts beside it. PR #488 also edits docs/workers/README.md (different section).

<!-- comment 2026-11-30T08:34:56.233Z -->

From #490's worker: pane 2:2's false 'Bash running 84 minutes' (2026-11-29 22:40 UTC) named a stale subagent call; that subagent sat 59 min in 'board guard --wait', past its 600 s hook timeout. Worth checking with this card's 'what holds it' work, or a card of its own.

<!-- comment 2026-11-30T08:39:22.753Z -->

Pull request #491 opened: Tell main when a review starts, and what holds one https://github.com/naeemba/dashboard/pull/491

<!-- comment 2026-11-30T09:19:35.332Z -->

Review loop on #491: floor-addressed after 2 rounds, converged, ready to merge. Round 1 fixed 4 threads (1 commit); the final pass fixed the 2 low ones left (startsBySweep tests, stale hold-notice docs in docs/ship and docs/workers; 2 commits), and the final check accepted both. Commits d09f9afd 8cf2590b 2edf57e1. No conflict with main, nothing blocked on a person, CI green on the head commit. The card's ask and design are unchanged.

<!-- comment 2026-11-30T09:39:25.193Z -->

Pull request #491 merged: Tell main when a review starts, and what holds one https://github.com/naeemba/dashboard/pull/491
