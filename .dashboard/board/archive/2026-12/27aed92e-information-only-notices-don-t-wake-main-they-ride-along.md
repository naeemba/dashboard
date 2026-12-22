---
id: 27aed92e-3f52-4ede-b94b-df470534a01d
title: "Information-only notices don't wake main: they ride along with its next turn"
column: Done
order: 16.850746268656717
priority: high
parent: null
branch: information-only-notices-don-t-wake-main-th
pullRequest: 608
createdAt: 2026-12-08T13:11:36.974Z
updatedAt: 2026-12-08T13:31:12.546Z
finishedAt: 2026-12-08T13:31:12.546Z
---

Token burn: 7 days of session logs show ~18% of all usage is main sessions answering app notices, each wake re-reading a 200k+ context (this main averaged 231k over 5,440 calls). Many notices need no action from main: "the review of X started", "review held by …", "queued start q… started in pane …". Each costs a full context re-read for a one-line acknowledgement; ledger's main took 5 empty turns in 12 seconds on review-started notices.

Change: the app sorts the notices it types into a main session into two kinds.
- Needs action (a worker's report / finished turn, a land or job result, a conflict, a cross-project message, anything that asks main to decide): delivered as today, wakes main.
- Information only (review started, review held and why, a queued start started, and any other notice that only says something began or is waiting): not typed while main is idle. Held and delivered together, prepended to the next notice or message that wakes main anyway, or when the person types into main.

Find where the app types notices into the main session and where each notice kind is built; the kind belongs to the notice where it is built (one predicate, errors-rule-1 style), not a text match on the message. A decision module with a test (workflow-rule-2). Update the feature's docs and README.md for what a person sees: main no longer answers "review started" on its own.

Out of scope: Claude Code's own background-Bash task notifications (pr land verdicts); those are the harness's.

Source: token-burn analysis 2026-12-08 over ~/.claude/projects session logs. Takes over the review-started bullet of card 2f9edc9a.

<!-- comment 2026-12-08T13:21:11.827Z -->

Pull request #608 opened: Information-only notices don't wake main: they ride along with its next turn https://github.com/naeemba/dashboard/pull/608

<!-- comment 2026-12-08T13:29:43.447Z -->

Review loop converged in 2 rounds, ready to merge. ee6ef938 keyed held notices by message id (a withdrawn earlier message gets its notices back) and rewrapped a long comment line. Nothing open; CI green on the head commit.

<!-- comment 2026-12-08T13:31:12.460Z -->

Pull request #608 merged: Information-only notices don't wake main: they ride along with its next turn https://github.com/naeemba/dashboard/pull/608
