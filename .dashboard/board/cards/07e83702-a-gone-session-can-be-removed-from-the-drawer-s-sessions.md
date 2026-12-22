---
id: 07e83702-6093-4cc4-9ead-f0254e68da23
title: A gone session can be removed from the drawer's Sessions list into a Memory section, and resumed from there
column: Doing
order: 5
priority: medium
parent: null
branch: a-gone-session-can-be-removed-from-the-draw
assignee: benyamin chehrazi
agent: terminal 4
createdAt: 2026-12-21T17:34:51.549Z
updatedAt: 2026-12-22T10:38:40.164Z
---

Split from fa9391ac (session dots), its comment #1. Benyamin added (2026-12-21): a session that is gone (its pane closed, its card Done or its PR merged) can be closed and removed from the Sessions list, by key and by mouse, and the app may clear them itself. What it did is kept as a short summary (title, outcome, PR link, date) in a new Memory section of the drawer, so the list stays short but the history stays readable. The summary comes from the worker's last report. A removed session can still be resumed from its Memory entry if Claude still has it.

Found while building the dots: a worker's last report lives only in memory (session-requests.ts lastMessages, released-panes.ts), so Memory needs it captured and written when the report lands, a new zod-parsed field in session-index.json. Removal is a state change: a new action beside session.rename, refused as a value for a running session. The dot's 'closed' state (src/shared/drawer/session-state.ts) says which rows are gone.
