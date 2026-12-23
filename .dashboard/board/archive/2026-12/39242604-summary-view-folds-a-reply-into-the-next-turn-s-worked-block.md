---
id: 39242604-c138-46c1-ad04-047949fb3213
title: Summary view folds a reply into the next turn's "worked" block when a notice wakes the agent after it
column: Done
order: 734
priority: high
parent: null
branch: summary-view-folds-a-reply-into-the-next-tu
pullRequest: 732
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T00:21:52.693Z
updatedAt: 2026-12-23T00:47:49.426Z
finishedAt: 2026-12-23T00:47:49.426Z
---

User, 2026-12-23, with screenshots of main's Claude screen: main ended a turn with a long reply to the user (the "General as a page the manager's agent writes" message). A background task notification (a `pr land` finishing) then woke main, which ran one tool and wrote a short line. In the summary view the long reply was folded inside the "worked" block and hidden; only the short line showed. "this part that was your message to me, went to the worked and was not visible."

So chat-turns.ts (and opensTurn/startsTurn in chat-transcript.ts) does not treat a task notification as opening a new turn here, or treats the earlier turn's final text as work once more assistant output follows it.

Want:
1. Text that ended a turn (the assistant's last message before it stopped) always shows as a reply, never folded as work, whatever follows it.
2. A task notification, a held-by-the-app notice, or a worker report that wakes the agent opens a new turn in the summary view, as a user message does.
3. Tests in chat-turns.test.ts for: reply then notification then tool then short reply (both replies shown); several notifications in a row.
4. /copy and the context popup split turns the same way (#724 shares the rule).
Docs: the chat feature README's summary-view section.

<!-- comment 2026-12-23T00:33:46.489Z -->

Pull request #732 opened: Open a turn where a background task's end wakes the session https://github.com/naeemba/dashboard/pull/732

<!-- comment 2026-12-23T00:47:00.374Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed: an idle task notification no longer opens an empty turn (acca5f16d); a test pins the not-busy guard (acca5f16d); chat-events typing tidy-up (1f07a41ea). Re-review left nothing open. CI passed on the head commit. No change to the card's asks or design.

<!-- comment 2026-12-23T00:47:49.264Z -->

Pull request #732 merged: Open a turn where a background task's end wakes the session https://github.com/naeemba/dashboard/pull/732
