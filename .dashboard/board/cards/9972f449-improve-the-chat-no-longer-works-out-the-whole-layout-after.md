---
id: 9972f449-2ac9-43a2-9c0f-a7dca6f9d214
title: "[Improve] The chat no longer works out the whole layout after every update"
column: Ship
order: 1
priority: medium
milestone: v3
parent: null
branch: improve-the-chat-no-longer-works-out-the-wh
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T15:08:39.734Z
updatedAt: 2026-12-31T15:44:00.225Z
---

- **Now:** about three quarters of the window's own script time is one function, the chat log's delayed paint. It paints, then reads the log's size and scroll place at once, which makes the browser lay the page out again there and then.
- **Measured:** on 2026-12-31, in an hour of normal work with 3 to 5 workers on 3.0.0-alpha.4. 1,561 calls in 6 minutes of recording: 3 ms typically, 20 ms for the slowest 1 in 20, 80 ms at worst, and more the more agents write. About 7.3 of its 8.5 seconds were layout and style work.
- **Also seen:** in the same recording the rows of the strips (class `chat-task`) were taken off the page and put back about 17 times a second. Whether they needed it was not checked.
- **Better:** an update reads the size at most once, when the browser has laid the page out anyway, or not at all when nothing depends on it. Rows that did not change are not rebuilt.
- **Must keep working as today:** following the end of the log, keeping the reader's place, and the reader's selection.
- **Where:** `src/renderer/chat/chat-log-view.ts`
- **Done when:** a before and after recording in a demo app with several agents writing at once shows the drop in time per update, and the numbers are in the pull request.
- **Related:** e6e296e5, covered workers still repaint while you type (same file).
