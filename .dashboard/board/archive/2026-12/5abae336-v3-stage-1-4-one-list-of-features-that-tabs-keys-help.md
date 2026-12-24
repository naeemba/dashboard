---
id: 5abae336-7d9a-4a32-86df-1515f34be517
title: "v3 stage 1.4: one list of features that tabs, keys, help, commands and agent tools read"
column: Done
order: 756
priority: high
milestone: v3
parent: null
branch: v3-stage-1-4-one-list-of-features-that-tabs
pullRequest: 756
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-24T21:55:56.277Z
updatedAt: 2026-12-24T22:34:54.795Z
finishedAt: 2026-12-24T22:34:50.883Z
---

Goal: one list of the app's features, which every door reads. Nothing visible changes; the switch itself is the next card (4b19fc41).

Part 6 of docs/research/v3-plan-details.md has the shape and the list. A feature is one entry in one list in src/shared: its name, what it needs, and what it owns (views, actions and keys, command nouns, tools, settings, text given to agents, timers).

- Optional: board, workers, workflows, browser, files, notes, editor, manager, jobs, usage, remote host, markets. Cannot be turned off: projects, agents, terminals, settings, keys, errors. List only what exists today: workflows come in stage 5.
- Doors that must read it: the project views, the key rows in ACTIONS, the help, the command nouns, the MCP tools, the text given to main and workers, timers. Settings rows where they exist.
- A test fails when a view, an action, a command noun or a tool belongs to no feature, or to two.
- One predicate, 'is this feature on for this project', which today always says yes. The next card gives it an answer. No check of its own in any door.
- Keep the existing lists (PROJECT_MODES, ACTIONS and the rest) where they are the right home; a feature points at their rows and does not copy them.
- It is code in the app, not a plug-in system.

Read first: docs/research/v3-plan.md, then parts 2, 3, 6 and 10 of docs/research/v3-plan-details.md. main is v3 now; do not touch the 2.x branch.

Working rules: the person is asleep, so do not stop for a question that has a sensible answer: pick, and list the pick in the pull request. Stop only if the card turns out wrong. Keep the change to this card; a second problem becomes a line in your report. Update the feature docs in the same pull request. Never test against the real userData or the real ~/.dashboard: use a copy of the app with its own folders.

<!-- comment 2026-12-24T22:13:46.015Z -->

Pull request #756 opened: One list of the app's features that every door reads https://github.com/naeemba/dashboard/pull/756

<!-- comment 2026-12-24T22:33:59.913Z -->

converged, ready to merge: 1 review round on #756, 9 findings (6 low, 3 nit) all fixed and accepted by the final check, nothing open, CI green on the head commit

<!-- comment 2026-12-24T22:34:50.338Z -->

Pull request #756 merged: One list of the app's features that every door reads https://github.com/naeemba/dashboard/pull/756

<!-- comment 2026-12-24T22:34:54.708Z -->

Pull request #756 merged: One list of the app's features that every door reads https://github.com/naeemba/dashboard/pull/756
