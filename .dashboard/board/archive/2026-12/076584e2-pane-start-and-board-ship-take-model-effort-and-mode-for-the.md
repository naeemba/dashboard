---
id: 076584e2-bbc5-477d-9f45-7ac84f2f80ec
title: pane start and board ship take --model, --effort and --mode for the worker they start
column: Done
order: 487
priority: medium
parent: null
branch: pane-start-and-board-ship-take-model-effort
pullRequest: 578
createdAt: 2026-12-07T08:34:19.467Z
updatedAt: 2026-12-07T09:14:09.809Z
finishedAt: 2026-12-07T09:14:09.809Z
---

Ask (user, 2026-12-07): starting a pane through dashboard should take more options, such as which model the worker runs on.

Today every worker starts the same way: workerFlags in src/main/workers/dispatch.ts passes --permission-mode auto and nothing for model or effort, so a worker runs on whatever Claude Code defaults to. A Claude screen can already change these by hand (ChatPreferences in src/shared/app/bridge.ts: model, permissionMode, effort, fast; /model, /effort, the foot), but nothing lets main choose them at start.

Wanted:
- pane start, pane run and board ship take --model <name|alias>, --effort <low|medium|high|xhigh|max> and --mode <permission mode>, and the MCP tools pane_start, pane_run and board_ship take the same as parameters.
- Both pane kinds honour them: a terminal worker gets claude --model/--effort flags (whatever this Claude Code version accepts), a Claude screen starts with them as its ChatPreferences so its foot shows them.
- A queued start keeps its options until it starts; a resume after a restart keeps the model and effort the worker started with.
- An unknown effort or mode is refused where it is decided (errors-rule-1), with the allowed values in the refusal. A model name is passed on, not validated against a list that goes stale.
- Optional defaults in settings (workers.model, workers.effort) used when a start names none; the review loop's agents keep their own choice unless this says otherwise.
- --mode default stays auto; a mode that would make the worker stop to ask (default, plan) is allowed but the usage says the worker then waits on a person.
- pane list/status show a worker's model when it was given one.
- Usage text, the dashboard-browser/dispatch skill text that lists pane start's flags, the help dialog if a key or screen changes, and docs/workers README + history.

Not here: changing a running worker's model from main (pane send /model covers it).

<!-- comment 2026-12-07T08:53:09.376Z -->

Pull request #578 opened: pane start, pane run and board ship take --model, --effort and --mode https://github.com/naeemba/dashboard/pull/578

<!-- comment 2026-12-07T09:13:07.201Z -->

Review loop converged, ready to merge: 2 rounds. Round 1 fixed 5 findings in c21fbb7b: terminal resumes keep their model/effort, dropPane forgets the model, screen-workers.json saves a validated WorkerChoice, EFFORT_LEVELS alias removed. Round 2 fixed 2 nits in 380cfc65 and 898cbd56. Nothing open. CI passed on the head commit 898cbd56.

<!-- comment 2026-12-07T09:14:09.774Z -->

Pull request #578 merged: pane start, pane run and board ship take --model, --effort and --mode https://github.com/naeemba/dashboard/pull/578
