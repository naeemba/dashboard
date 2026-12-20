---
id: 963cc118-318b-47ae-a4a4-f1f11dc8eec5
title: A signal-killed pane is logged as a clean exit (code 0)
column: Done
order: 423
priority: low
parent: null
branch: a-signal-killed-pane-is-logged-as-a-clean-e
pullRequest: 503
createdAt: 2026-11-30T14:17:08.576Z
updatedAt: 2026-11-30T17:58:29.305Z
finishedAt: 2026-11-30T17:58:29.305Z
---

paneExitEntry (src/shared/app/log-entry.ts:156, called from src/main/main.ts:232) logs an agent killed by SIGKILL, an out-of-memory kill or a segfault as 'agent in pane N exited (code 0)' at info. Agent panes exec claude, so node-pty reports { exitCode: 0, signal: 9 }, and ShellExit and the pane host's exit message drop the signal. Cost: someone reading the log after an out-of-memory kill sees a normal exit. Issue: https://github.com/naeemba/dashboard/issues/500 Review: https://github.com/naeemba/dashboard/pull/499#discussion_r4740396541

<!-- comment 2026-11-30T17:22:00.363Z -->

Shipped 2026-11-30. Since #499 the signal reaches main.ts:237 (death) but paneExitEntry takes only exitCode. Pass the death's signal and its out-of-memory / host-lost reason through, log 'killed by <SIGNAL>' / 'out of memory' / 'pane host lost' at warn, reuse #499's deathText wording source rather than a second copy; test it. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T17:28:38.776Z -->

PR #503. All pane deaths go through settlePaneDeath (dead-agent.ts): it asks the journal once, then logs the cause with deathCause wording at warn ('killed by SIGKILL', '(out of memory: …)', 'pane host lost') and tells an agent's main. Other places that do this job: (1) both main.ended doors in pane-shells.ts now route to it, and a callsOf test counts settlePaneDeath, paneExitEntry and main.ended calls; (2) screen sessions in chat-sessions.ts are not logged and still use endedWith, which now shares withEnding; (3) a plain shell whose spawn fails is still never logged, as before this change.

<!-- comment 2026-11-30T17:29:00.916Z -->

Pull request #503 opened: Log a pane's end by its cause: a signal, the memory or the pane host lost, at warn https://github.com/naeemba/dashboard/pull/503

<!-- comment 2026-11-30T17:57:10.171Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed at low: 3 findings below the floor (2 low, 1 nit), all fixed in ef002980, 8e598e6d, 4b4aa594 and accepted by the final check. The fixes: the screen session's end is settled and tested beside settlePaneDeath; the death line carries the pane's or session's own end time, because the line waits on the journal; stale comments and the PR description fixed. Nothing open, nothing blocked on a person, no conflict with main. CI passed on 4b4aa594. Design unchanged: the cause is still logged at warn with the deathCause wording.

<!-- comment 2026-11-30T17:58:29.271Z -->

Pull request #503 merged: Log a pane's end by its cause: a signal, the memory or the pane host lost, at warn https://github.com/naeemba/dashboard/pull/503
