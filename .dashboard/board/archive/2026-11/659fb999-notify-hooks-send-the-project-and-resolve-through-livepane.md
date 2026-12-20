---
id: 659fb999-7af0-4f20-8983-d35e1e0002d5
title: Notify hooks send the project and resolve through livePane
column: Done
order: 381
priority: urgent
parent: null
branch: notify-hooks-send-the-project-and-resolve-t
pullRequest: 455
createdAt: 2026-11-28T21:34:44.527Z
updatedAt: 2026-11-29T01:32:34.642Z
finishedAt: 2026-11-29T01:32:34.642Z
---

Whole-app review 2026-11-29.
Problem: livePane (live-pane.ts:9-19) exists because a shell the pane host kept through a restart still sends the id it was spawned with, and once an earlier project closes that id names another project's pane. The browser door (browser-requests.ts:102) and `failed` (session-requests.ts:719-724) send the project and call livePane. workerSettings bakes the literal spawn-time id into every notify hook, `notify ${id} ${state}` (dispatch.ts:213-214), with no project. notify() (session-requests.ts:693-700) checks only `openPanes(slot).includes(index)` on that stale id. workers-decision-14 (docs/workers/decisions.md:786-792) adopted livePane for StopFailure only; the comment 'a pane id is all a notify needs' predates the renumbering problem.
What happens: projects A, B, C are open, A closes, and B's worker 2:3 is kept through a restart, so B is now slot 1. When the worker finishes, its Stop hook sends `notify 2:3 done`. Either C's pane 3 is marked done and its pool slot settled, or the hook is refused as '2:3 is not open'. B's main never hears its worker finished, and the slot stays held.
Root fix: have workerSettings' notify hooks also send `--project "$DASHBOARD_PANE_PROJECT"`, added to GROWN_FLAGS so olderNotifyArguments drops it for an older app. parseSessionCommand reads it for notify. In session-requests.ts, resolve the sent id through livePane once, in the dispatcher, before notify and turnFailed run, then apply notOpen. Swapping the baked id for "$DASHBOARD_PANE" alone fixes nothing: both hold the spawn-time id. The project is the part that fixes it.
Deleted: turnFailed's own livePane call, once the dispatcher does it for both.
Guard: a session-requests test where slot numbers have shifted and `notify <old id> done --project <B's path>` marks B's pane, not C's; a parse test for the new flag and for olderNotifyArguments dropping it. Update the workers README acceptance line to cover Stop as well as StopFailure, and widen workers-decision-14.
Files: src/main/workers/dispatch.ts, src/main/workers/session-cli.ts, src/main/workers/session-requests.ts, src/main/panes/live-pane.ts, docs/workers/README.md, docs/workers/decisions.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T00:28:32.511Z -->

Pull request #455 opened: Read a pane's own id as this run numbers it, for every command it sends https://github.com/naeemba/dashboard/pull/455

<!-- comment 2026-11-29T01:20:28.999Z -->

Review loop finished: floor-addressed after 2 rounds. Round 1 fixed 2 threads (1 commit); round 2's fix pass took the 2 floor threads: reworded the paneProject comments, renamed the slotOf port to slotOfProject (2 commits). Nothing rejected, final check passed. Commits faefa4ba, a5a83f53, b78299b6. Still open: main moved and the PR now conflicts on src/main/panes/live-pane.ts, so CI never ran. Needs main merged in (/pr-conflicts) before it can merge. The card's ask and design did not change.

<!-- comment 2026-11-29T01:32:34.605Z -->

Pull request #455 merged: Read a pane's own id as this run numbers it, for every command it sends https://github.com/naeemba/dashboard/pull/455
