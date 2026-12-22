---
id: 07e83702-6093-4cc4-9ead-f0254e68da23
title: A gone session can be removed from the drawer's Sessions list into a Memory section, and resumed from there
column: Done
order: 713
priority: medium
parent: null
branch: a-gone-session-can-be-removed-from-the-draw
pullRequest: 705
assignee: benyamin chehrazi
agent: terminal 4
createdAt: 2026-12-21T17:34:51.549Z
updatedAt: 2026-12-22T12:28:26.405Z
finishedAt: 2026-12-22T12:27:47.075Z
---

Split from fa9391ac (session dots), its comment #1. Benyamin added (2026-12-21): a session that is gone (its pane closed, its card Done or its PR merged) can be closed and removed from the Sessions list, by key and by mouse, and the app may clear them itself. What it did is kept as a short summary (title, outcome, PR link, date) in a new Memory section of the drawer, so the list stays short but the history stays readable. The summary comes from the worker's last report. A removed session can still be resumed from its Memory entry if Claude still has it.

Found while building the dots: a worker's last report lives only in memory (session-requests.ts lastMessages, released-panes.ts), so Memory needs it captured and written when the report lands, a new zod-parsed field in session-index.json. Removal is a state change: a new action beside session.rename, refused as a value for a running session. The dot's 'closed' state (src/shared/drawer/session-state.ts) says which rows are gone.

<!-- comment 2026-12-22T10:44:40.018Z -->

Stopped at the start-task gate before any code: #699 (needs notice) changes three files this card needs.
- src/shared/app/bridge.ts: I add removeSession and a memory flag on listSessions, near renameSession (~l.212). #699's hunks are at l.70 and l.246, so the changes don't overlap.
- src/main/workers/session-ports.ts: one new port, `reported(pane, text, transcript)`, at the end of the type. #699 changes `mark` at l.58.
- src/main/workers/session-requests.ts: one call to ports.reported beside `lastMessages.set` (l.546). #699's hunk starts at l.551.
Expected to merge cleanly. Say go on and I build it.

Plan:
- session-index.json: rows are never deleted, since labels count rows. A row gains `removedAt?` and `report?: {outcome, pullRequest?, at}`. Both are parsed with zod (installed only through the SDK, so it becomes a direct dependency). A bad field drops the field, never the row. A row is in Memory while removedAt >= lastUsedAt, so a resume brings it back to Sessions with no extra write.
- Capture: on each stop with a last message, the store takes the session id from the transcript's file name, or from the pane if there is no transcript. It keeps a capped summary: the `Outcome:` line (else the first line), plus a PR URL or `#n`.
- session.remove action beside session.rename: refused as a value while stillRunning or runningIn says the session runs. Only that action calls store.remove.
- Drawer: Memory is a third DRAWER_TOOLS row with its own key (Ctrl+Shift+M, to be checked for clashes). It lists label · outcome · PR · date, with Load more and filtering. Enter or a click resumes through the existing sessions:resume.
- Removing from Sessions: Delete on a closed row while the filter is empty, or the row's × with the mouse. This follows chat attachments: × plus Delete.
- help.ts blurb, TOOL_LOOKS key hints, docs/drawer README and history, actions README.
- Left out: the app clearing gone sessions on its own (the card says it "may"). That becomes a follow-up.

<!-- comment 2026-12-22T10:59:02.588Z -->

Pull request #705 opened: Drawer: a gone session moves into a Memory tool, keeping its last report, and resumes from there https://github.com/naeemba/dashboard/pull/705

<!-- comment 2026-12-22T10:59:44.196Z -->

Pull request #705 opened: Drawer: a gone session moves into a Memory tool, keeping its last report, and resumes from there https://github.com/naeemba/dashboard/pull/705

<!-- comment 2026-12-22T12:27:46.855Z -->

Pull request #705 merged: Drawer: a gone session moves into a Memory tool, keeping its last report, and resumes from there https://github.com/naeemba/dashboard/pull/705

<!-- comment 2026-12-22T12:28:26.329Z -->

Pull request #705 merged: Drawer: a gone session moves into a Memory tool, keeping its last report, and resumes from there https://github.com/naeemba/dashboard/pull/705
