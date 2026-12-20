---
id: d14fa193-13d5-45cb-a6c5-f3682c64e432
title: Stall notice fired on a worker waiting on its own CI wait
column: Cancelled
order: 35
priority: high
parent: null
branch: stall-notice-fired-on-a-worker-waiting-on-i
createdAt: 2026-11-28T18:46:19.490Z
updatedAt: 2026-11-28T19:41:54.796Z
finishedAt: 2026-11-28T19:41:54.796Z
---

Retro 2026-11-28 (new-crm session cb89e511): new-crm-terminal-2 was 'paused, waiting on 1 background task' (correct), then got 'has shown no sign of life for 20 minutes ... It may be stuck' while it waited on its own pr wait after a push. #436 (stall.ts, PAUSE_CEILING_MS 30 min) and #434 (pausedAtWork) both touch this, yet the 20-minute notice still fired. First trace which path sent it (the app log in ~/.config/Dashboard/dashboard.log, times UTC, and new-crm's session) and why the paused state and the ci wait (pane pool ciWaits, holdsSlot) were not read; there may be two separate notions of 'waiting on background work' (isPaused, pausedAtWork, ciWaits, holdsSlot): make them one.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T19:39:57.958Z -->

Traced: the card's premise is wrong, so no code change. The worker was not waiting on its CI wait when the notice fired. Worker transcript (new-crm worktree release-e2e-7-8..., session 03426c92) and main's (cb89e511), UTC:
- 16:08:53 Stop with pr wait 1324 in the background: paused, correctly.
- 16:35:00 that pr wait exited 0 ('checks passed on 07af897'). The task notification woke the worker: UserPromptSubmit fired, so the app marked it running and its stall clock started from there.
- 16:35:02 to 16:42:28: one model call took 7.5 minutes (machine load average 58 to 77, which the worker measured at 16:06).
- 16:42:28 it asked for Bash 'tail -5 <pr wait output>'. The user's own PreToolUse hook, node ~/.claude/scripts/rtk-hook.js, took 858 s (durationMs 858460 in the transcript), until 16:56:59. Every other Bash call that day passed its hooks in under 20 s.
- 16:57:17.155 the stall notice: 'silent 20 minutes', and it named no tool. 16:57:17.418 the tail returned.
So for 22 minutes the app heard no hook. The worker was in fact held, on a hook under machine load, not paused. isPaused, pausedAtWork, ciWaits and holdsSlot were rightly not read: none of them held after 16:35. A paused worker cannot stall at all: silentAtWork (session-requests.ts:336) counts only a pane whose last hook was 'running', and every Stop sets a state.
Sibling paths checked: the stall sweep is one place (stallWatch.sweep via tellStalls). The pause and slot readers are isPaused, pausedAtWork (worker-roster.ts:20,29), holdsSlot (pane-pool.ts:87) and slot-panes agentWorksIn. They differ on purpose (worker-roster.ts:24-28, ship-decision-9: a pause only on pr wait gives its slot back but keeps its worktree), so merging them would undo that decision.
One open question, not proven: the notice named no tool, so the app never got the PreToolUse sign for the 16:42 call. If a Claude screen's PreToolUse callback (screen-workers.ts:126) waits for slow command hooks rather than running beside them, a call held in a slow hook reads as plain silence: a 20-minute limit and no tool named, where a running tool gets 30 minutes.

<!-- comment 2026-11-28T19:41:47.813Z -->

Closed as not a bug by main: the notice was accurate (no hook for 22 min: a 7.5 min model call under load, then the rtk PreToolUse hook held 858 s). Follow-up on screen PreToolUse timing not opened: it would only change a 20 min limit to 30 for a call held in a slow hook.
