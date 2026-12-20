---
id: 17fb920b-e2e3-4053-a466-af72e2ce5b85
title: Browser tabs are closed by asking the agent that owns them, never silently
column: Done
order: 335
priority: medium
parent: null
branch: browser-tabs-are-closed-by-asking-the-agent
pullRequest: 406
createdAt: 2026-11-26T12:12:57.428Z
updatedAt: 2026-11-26T17:01:22.028Z
finishedAt: 2026-11-26T17:01:22.028Z
---

From the Rust review (/tmp/rust-review.md): 11 open project-browser tabs held about 517 MB. The user's rule: never close a tab just because it is idle; the agent responsible for it decides.

Each tab already has an owner (the session that opened or claimed it). Two triggers:
1. An agent ending: when its pane is released or finished, or its session ends, and it still owns open tabs, the app asks that agent first (a message naming the tabs: keep or close) and closes only those it lets go. A tab whose owner is gone with no answer is left open and listed, not closed.
2. Idle tabs: a tab that sees no browser_* call and no user input for 30 minutes (a setting) gets one question to its owning pane: may it be closed? Yes closes it; no or no answer keeps it, and it is not asked again until it has been used and gone idle again.

A tab the user opened or is looking at is never asked about. Decision modules with tests (who to ask, when the idle timer resets), the dashboard-browser skill and the browser docs updated.

<!-- comment 2026-11-26T14:38:17.822Z -->

Overlap with card 95a08d4a (pane pool) was reported to main, and main said go on. The shared files are wiring only: src/main/main.ts ports and one field each in src/shared/settings/settings.ts. Trigger 1 as built: the ending agent is not asked at the release, because the release kills it. The skill tells agents to close or release their tabs before they finish, and a pane let go of with tabs still held tells its main which tabs it left open (browser-decision-10).

<!-- comment 2026-11-26T14:39:20.118Z -->

Pull request #406 opened: Browser tabs are closed by asking the agent that holds them, never on a timer https://github.com/naeemba/dashboard/pull/406

<!-- comment 2026-11-26T16:46:30.296Z -->

Review loop: 4 rounds, floor-addressed, 0 rejected, final check accepted. Round 2 changed the design: workers were never asked (the question turn overwrote their report and swallowed main's done notice); only mains got the idle question. Per main's decision, 1a90dca0 restores asking the worker: once its turn ends with nothing running while it holds tabs it opened, it gets one prompt (Claude screen or typed into a terminal worker). That turn opens with 'The Dashboard app asks:' and is kept out of its report, main's notice and auto-release (app-question.ts). Asked once per holding; a release afterwards hands leftovers to the user and tells main. browser-decision-10 updated. 253c5a64 keeps main.ts under 600 lines merged with main. CI passed on 253c5a64. Converged, ready to merge.

<!-- comment 2026-11-26T16:59:14.512Z -->

Merged origin/main after #408 (pane pool) in 0d53c008: kept both workers.cap + pool.drain and browser.idleMinutes + turnEnded. pane.send now takes the shared panePrompt, so main.ts stays at 600 code lines. pnpm check passes. CI passed on 0d53c008. Converged, ready to merge.

<!-- comment 2026-11-26T17:01:21.996Z -->

Pull request #406 merged: Browser tabs are closed by asking the agent that holds them, never on a timer https://github.com/naeemba/dashboard/pull/406
