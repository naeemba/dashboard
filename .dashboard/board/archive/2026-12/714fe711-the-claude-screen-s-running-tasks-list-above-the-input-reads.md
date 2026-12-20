---
id: 714fe711-b513-48ec-ae02-df2153f4c68f
title: The Claude screen's running-tasks list above the input reads as a tidy list, not raw shell lines
column: Done
order: 565
priority: medium
parent: null
branch: the-claude-screen-s-running-tasks-list-abov
pullRequest: 652
createdAt: 2026-12-19T18:12:31.796Z
updatedAt: 2026-12-19T20:49:21.298Z
finishedAt: 2026-12-19T20:49:21.298Z
---

The owner's screenshot (another project's main): above the message input, each background task is shown as its raw command line, e.g. `while pgrep -f 'pr land 15(89|91|94|96|87)' >/dev/null; do sleep 60; done; node "$DASHBOARD_COMMAND" pr land 1598 2>&1 | tail -3`, followed by a dim 'shell command' label. Four of them form a wall of shell text pressed against the input, with no status, no time and no separation. They asked to improve its design.

Direction (adjust if the code shows a better fit):
- A row leads with what the task is. That's the description the Bash call gave (run_in_background calls carry one) or, failing that, a short form of the command: the program and its key words, e.g. 'pr land 1598'. The full command goes in a tooltip and in the row's expanded view.
- Each row shows its state (running, done, failed, with the exit code) and how long it has run.
- The list sits in its own panel, set apart from the input, with a header that counts the tasks. Past about three rows it folds to the first rows plus '+N more', which expands.
- Keyboard first: the rows are reachable and expandable with the arrow keys and Enter (conventions-rule-1). Update help.ts and the chat docs if keys change.
Screenshots before and after in the pull request, from node scripts/performance/screenshot.mjs, at a narrow and a wide width.

<!-- comment 2026-12-19T18:28:21.429Z -->

Pull request #652 opened: Show Claude's running tasks as a panel with names, states and clocks https://github.com/naeemba/dashboard/pull/652

<!-- comment 2026-12-19T19:02:33.465Z -->

Review loop on #652 converged, ready to merge: 2 rounds, 7 findings fixed, 0 rejected, nothing open; main merged in (cf477228, merged automatically); CI green on the head commit.

<!-- comment 2026-12-19T19:20:45.285Z -->

Before/after screenshots (900 px and 1920, demo main with four background tasks) added to #652's description, taken with #659's screenshot.mjs from scratch worktrees; nothing committed to the branch. They show a possible bug: a Bash description over four words is cut ('Print the date every'), since it seems to go through shortCommand's four-word cap instead of call.description.

<!-- comment 2026-12-19T19:29:52.549Z -->

Rows now show the Bash call's whole description, with only an overflow cut by CSS ellipsis. ea111061 carries task_started's tool_use_id onto a task that background_tasks_changed listed first. 3b861b71 shortens only a read command. Tests pin both. After shots retaken. Re-review: all 3 earlier threads verified and resolved; 1 medium found and fixed (3b861b71); 1 low out-of-scope fixture issue went to #663 and card 9f552849.

<!-- comment 2026-12-19T20:49:21.267Z -->

Pull request #652 merged: Show Claude's running tasks as a panel with names, states and clocks https://github.com/naeemba/dashboard/pull/652
