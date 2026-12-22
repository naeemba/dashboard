---
id: 827d2df9-940d-45b5-9771-3a9685b085d3
title: "Main can change a running worker's model: pane send of a slash command reaches the worker as that command, and pane model <id> <name> switches a screen"
column: Done
order: 16.82587064676617
priority: high
parent: null
branch: main-can-change-a-running-worker-s-model-pa
pullRequest: 594
createdAt: 2026-12-07T14:45:26.459Z
updatedAt: 2026-12-07T15:40:40.380Z
finishedAt: 2026-12-07T15:40:40.380Z
---

Ask (user, 2026-12-07): 'use opus everywhere… make sure the current working items will switch to opus'. Main typed `pane send <id> "/model opus"` into six running workers; none switched. The session log shows why: pane send appends the report ask to the text, so the worker received the command /model with args "opus\n\nWhen done, end your turn with your report to main-dashboard…". And the workers are Claude screens (entrypoint sdk-ts): /model on a screen is the screen's own command (screenCommand in src/shared/chat/chat-commands.ts, run in src/renderer/chat/chat-screen-dispatch.ts, applied through chatConfigure), handled only when typed in the screen's box; text arriving from pane send goes to the session as a prompt. So main has no way to change a running worker's model, effort or mode; the only route was releasing and restarting the worker, losing its conversation.

Wanted:
- pane send never appends the report ask to a line that starts with a slash (a command); say so in its usage.
- A verb (pane model <id> <name|alias>, or pane set <id> --model/--effort/--mode, whichever fits the command's shape) that applies ChatPreferences to a running screen through the same path the screen's own /model uses, and for a terminal worker types /model <name> on its own line. It answers what the worker runs on now; pane list then shows the new model (it shows the start model today).
- The MCP tool beside it, README, help and docs/workers.
- Tests for the decision (screen or terminal, command line or prompt).
Related: card d7145073 (one setting for every stage) covers new starts; this covers workers already running.

<!-- comment 2026-12-07T14:53:20.529Z -->

Overlap, other functions only: #592 (0aa01c10) changes session-cli.ts and session-requests.ts (report cutting), this adds the model verb beside send; fa5c76b9 changes session-actions.ts and main.ts (idle compaction), this adds a pane.model wiring line in main.ts. #592 takes workers-decision-21; this takes workers-decision-22.

<!-- comment 2026-12-07T14:57:40.572Z -->

Pull request #594 opened: pane model moves a running worker onto another model; pane send asks no report of /model, /effort, /fast https://github.com/naeemba/dashboard/pull/594

<!-- comment 2026-12-07T15:18:33.028Z -->

Review loop: converged, ready to merge. 2 rounds, 6 findings all addressed (f14fdfd7, fd22ae7f, 3e1e9eb7), none rejected. Merged main in (conflicts in README, workers decisions, session-actions.ts resolved; main's decision-21 kept beside this one's 22); pnpm check passed, CI green on the head commit. Design note: pane send skips the report ask only for /model, /effort, /fast, not every slash line, since /pr-conflicts and skills are work whose report main waits on (workers-decision-22).

<!-- comment 2026-12-07T15:40:40.348Z -->

Pull request #594 merged: pane model moves a running worker onto another model; pane send asks no report of /model, /effort, /fast https://github.com/naeemba/dashboard/pull/594
