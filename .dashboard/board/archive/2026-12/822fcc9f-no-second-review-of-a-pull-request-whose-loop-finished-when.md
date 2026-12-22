---
id: 822fcc9f-1845-4901-9566-706e80e4eeaf
title: No second review of a pull request whose loop finished when only merges from the base came since
column: Done
order: 16.83582089552239
priority: high
parent: null
branch: no-second-review-of-a-pull-request-whose-lo
pullRequest: 602
createdAt: 2026-12-07T13:42:44.337Z
updatedAt: 2026-12-08T11:29:11.178Z
finishedAt: 2026-12-08T11:29:11.178Z
---

new-crm #1444: its review loop had finished (2 rounds). Its worker merged main in for a conflict and was waiting on CI when the app restarted; the session was not resumed and the app started a fresh "Review pull request #1444 … the app found it ready and marked it a draft". Cost: a 9-minute loop, 6 subagents, 2 more commits, a flaky CI run, about 40 minutes later merge and roughly 3% of weekly usage, after which main reported "nothing new can start".

Why the app decided this is an inference (the head moved past the "Review loop finished" record by a merge-from-base commit); find the decision first.

Wanted: the review sweep does not start a new loop on a pull request whose card records a finished loop when every commit since is a merge from the base branch; it waits on CI for the new head, or tells main. A restart resumes a worker that was waiting on CI rather than dropping it. Test the decision.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T11:15:37.043Z -->

Found the decision. reviewFinished (src/main/ship/review-finished.ts) already treats a merge of the base as seen when the branch's diff is unchanged. For #1444's merge 43ad7930d (main merged in, with a conflict) the branch's diff WAS unchanged. But git showed one added block in backoffice-openapi.json, a block ending in the same `}` lines that sat just before it, starting at those braces instead. The hunk-by-hunk comparison read that as new work, and the second loop started. Fixed: what each file adds and removes is now compared in no order. Checked on the real merge: it now reads as seen.

Restart part not done: at the 17:08:50 restart to 2.69.1 the pane host kept new-crm terminal 3. 14 s later the claude in it exited on its own with code 1 and no signal. No pane.reap ran and no kill is logged, and the session has no debug log. So nothing in the app dropped it that I could find. It needs its own card if it happens again.

<!-- comment 2026-12-08T11:17:10.150Z -->

Pull request #602 opened: Read a merge of the base as seen when git only places an added block elsewhere https://github.com/naeemba/dashboard/pull/602

<!-- comment 2026-12-08T11:28:05.891Z -->

Review loop on #602: 1 round, converged, ready to merge. Fixed: the comment and docs claim about keep-both conflict resolutions (4d15a506), and a two-file test keeping changed lines grouped per file (f9472d0b). None rejected, no conflicts, CI green on the head commit. Still open from the card: resuming a worker waiting on CI after a restart was not done; the cause was not found in the app (see #1).

<!-- comment 2026-12-08T11:29:11.140Z -->

Pull request #602 merged: Read a merge of the base as seen when git only places an added block elsewhere https://github.com/naeemba/dashboard/pull/602
