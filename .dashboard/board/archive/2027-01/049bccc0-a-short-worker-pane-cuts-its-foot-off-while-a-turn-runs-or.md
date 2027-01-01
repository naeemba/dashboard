---
id: 049bccc0-9bfe-4f85-8dfc-62b00dfe75f4
title: A short worker pane cuts its foot off while a turn runs or the task strip is open
column: Done
order: 873
priority: medium
parent: null
createdAt: 2026-12-26T23:52:53.276Z
updatedAt: 2027-01-01T14:48:16.584Z
finishedAt: 2027-01-01T14:48:16.584Z
---

**A short worker pane cuts its foot off while a turn runs or the task strip is open** (`src/renderer/chat/chat.css`, the `max-height: 118px` rule, and `chat-tasks.css`)

The 118px threshold counts the box, the foot and the padding of the log alone. The working line (26px) and the task strip (up to 30% of the pane) come on top, and neither shrinks. In the old look, a pane 119 to 144px tall has its foot cut by up to 26px while a turn runs, up to 185px tall with the task strip open, and up to 224px with both. Send a message in a worker 125px tall: the model name and the context meter are out of sight until the turn ends.

Let the task strip and the queued messages shrink (`min-height: 0`), drop the padding of the log in a short pane, and count the working line in the threshold, as the review comment gives it for the v3 look.

Issue: https://github.com/naeemba/dashboard/issues/824
Review: https://github.com/naeemba/dashboard/pull/820#discussion_r5063541184

<!-- comment 2027-01-01T14:48:08.404Z -->

Closed on the person's word, 2027-01-01. The bug was measured in the old look, which is gone. In src/renderer/chat/chat-v3.css the new look counts the working line (a pane under 139px hides the foot on purpose), hides the task strip under 250px and the queue under 165px, so the foot is no longer pushed out. Read in the code, not tried in the app.
