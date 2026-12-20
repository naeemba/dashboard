---
id: 0123d7ae-ff7a-40da-9d41-487f6f670189
title: pane send answers typed when the pane's session is being replaced, and the text is lost
column: Done
order: 463
priority: urgent
parent: null
branch: pane-send-answers-typed-when-the-pane-s-ses
pullRequest: 548
createdAt: 2026-12-05T21:48:54.944Z
updatedAt: 2026-12-05T22:11:19.157Z
finishedAt: 2026-12-05T22:11:19.157Z
---

Retro 2026-12-06, new-crm. Main ran pane send 0:2 at 18:48:11 with a required fix (refuse an unknown fiscal year) and got 'typed into 0:2'. A review loop replaced the pane's session 27s later (old session b6d25346 got nothing after 18:47:31; new session 00ac7324 starts 18:48:36). Main found out at 19:41 by grepping the PR diff; #1431 nearly merged without the fix. Fix: while a pane's session is being handed over (review start, restart, any swap), pane send either holds the text and types it into the new session once it is ready, or refuses with why; never 'typed' for text no session received. Same for every door that types into a pane (pane send, the app's own notices). Test the decision.

<!-- comment 2026-12-05T21:57:19.435Z -->

Pull request #548 opened: Refuse pane send while a review is replacing the pane's session https://github.com/naeemba/dashboard/pull/548

<!-- comment 2026-12-05T22:10:22.914Z -->

Review loop: 2 rounds, floor-addressed, CI green on head, no conflicts. Ready to merge for what it covers. Still open against the card: only a review start marks the pane as handed over, so a restart or any other session swap still answers 'typed' if text comes in mid-swap. Design choice: text is refused, not held and retyped, and app notices for the pane are dropped.

<!-- comment 2026-12-05T22:11:19.129Z -->

Pull request #548 merged: Refuse pane send while a review is replacing the pane's session https://github.com/naeemba/dashboard/pull/548
