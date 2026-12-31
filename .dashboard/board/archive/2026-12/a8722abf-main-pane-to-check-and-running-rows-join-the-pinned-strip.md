---
id: a8722abf-4a96-46d8-9bb8-020d0b4bc69d
title: "Main pane: 'To check' and 'Running' rows join the pinned strip"
column: Done
order: 856
priority: medium
parent: null
branch: main-pane-to-check-and-running-rows-join-th
pullRequest: 878
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-22T11:21:18.960Z
updatedAt: 2026-12-31T11:53:03.345Z
finishedAt: 2026-12-31T11:53:03.345Z
---

Part of the main-pane summary view (research comment on card b5bdf4ea: concepts, mockups, sources). The user decided 2026-12-22: the summary view is the default, the choice remembered per screen. Step 5, builds on the Needs you strip. 'To check': this project's cards in Review with their pull request state, and failed jobs. 'Running': workers, queued starts and tasks, from what the screen already counts. Each row walkable, Enter goes to it. Rule in a module with a test. Docs: docs/chat/README.md.

<!-- comment 2026-12-31T10:55:04.177Z -->

Spec check. Read the card, the research on b5bdf4ea, and the strip merged in #872 (chat-needs.ts, chat-needs-strip.ts, chat-pick-strip.ts, needs-you.ts, worker-roster.ts). No code changed.

For the person to answer:

1. "To check" is already in the strip. #872 lists every item of the manager's Needs you, and those include Review cards ("in Review"), failed jobs ("job failed") and red pull requests ("checks failed"). Built as written, a card in Review shows twice, once under each heading. Move them out of Needs you, or leave them there? Suggested: move Review cards and failed jobs under To check, in this strip only; the manager stays as it is.
2. "Running" can be one line or many rows. The research mockup is one line of counts ("2 workers working, 3 queued, 1 task"); the card says "each row walkable, Enter goes to it". With 5 workers, 3 queued starts and 2 tasks, that is 10 more rows to walk, in a strip that takes at most 30% of the pane. Suggested: one row for workers and queued starts, where Enter opens the workers popup.
3. Tasks are already drawn twice: in the task strip, and on the summary view's live line. Running makes a third. Suggested: leave tasks out of Running.

Gaps that follow from those:

4. A queued start has no pane, so "Enter goes to it" cannot be met for one (queuedRows in worker-roster.ts says so). One row that opens the popup solves it.
5. The strip is hidden when nothing needs you. With a Running row it stays up whenever a worker is open. The spec does not say so, and the needs key's "Nothing here needs you" and the "Needs you" heading would both be wrong then.
6. "Workers" includes done and idle ones: the foot counts "3 workers: 2 working, 1 done". Running should say whether a finished worker counts. Suggested: use the foot's text (workerCount) unchanged.
7. A Review card whose checks failed has two rows today, "in Review" and "checks failed", and Enter leads to different places: the card, and the pull request or its pane. With the pull request state on the Review row it should be one row. Suggested: Enter keeps the red row's target when the checks failed, else opens the card.

For the builder to know: cardsInReview answers no cards when the Review column has an instruction of its own, so To check is empty of cards there. Snoozed items are already left out of what the strip is given; keep that for To check.

<!-- comment 2026-12-31T11:01:57.067Z -->

The person's answers (2026-12-31) to the three check-spec questions. These settle the spec and win over the description where they differ.

1. To check: in main's strip only, Review cards and failed jobs move out of Needs you and under To check, one row each. A Review card with failed checks is ONE row, not two. The manager stays as it is.
2. Running: one row with the foot's counts; Enter opens the workers popup. It is drawn only while the strip already shows something else (Needs you or To check). Running alone never keeps the strip up.
3. Tasks stay out of Running.

What follows: queued starts need no row or Enter target of their own, they are only in the count. The counts are the foot's, so finished or idle workers count exactly as the foot counts them today. The strip can now show To check with no Needs you rows, so the 'Needs you' heading and the 'Nothing here needs you' message must be right in that case too. Test in the rule's module: a Review card with failed checks gives one row; Running alone gives no strip; the manager's rows are unchanged. Docs: docs/chat/README.md.

<!-- comment 2026-12-31T11:02:00.870Z -->

Ship passed: The spec can be built: the person answered all three questions, and the answers are in the last comment. Main's strip only: Review cards and failed jobs move under To check, one row each; Running is one row of the foot's counts, Enter opens the workers popup, never shown alone; tasks stay out.

<!-- comment 2026-12-31T11:17:22.015Z -->

Built as comment 2 settled it, commit b4b325d13, pull request https://github.com/naeemba/dashboard/pull/878.

- To check: Review cards and failed jobs, one row each, in main's strip only. A card says how its pull request stands, or 'in Review' when unknown. A Review card with failed checks is one row, and Enter goes where the manager's red row goes; if only that red row is snoozed, Enter opens the card.
- Running: one row with the foot's worker count, Enter opens the workers popup, only under other rows. Not there when main is not Claude Code: that foot has no count and no popup.
- The heading is the first group's. 'Nothing here needs you' shows only when the strip is hidden. The manager's rows are unchanged.
- The rule is in src/renderer/chat/chat-needs.ts, tests in chat-needs.test.ts and needs-you.test.ts. Docs and help updated.

Tested: pnpm check passes (9643 tests, typecheck, lint, readme). In a demo app: a Review card, a failed job, Enter on Running.
Not seen on screen: a Review card with failed checks and where its Enter goes; tests only, the demo has no real pull request.
Two of the four screenshots (after-enter, after-today) were taken before a last tidy-up of how the headings are drawn; none is in Catppuccin Mocha. The installed app needs a rebuild and restart to show this.

<!-- comment 2026-12-31T11:17:25.748Z -->

Doing passed: Main's strip now has To check (Review cards and failed jobs, one row each) and Running (the foot's worker count, Enter opens the workers popup, never alone). Pull request #878 is open and pnpm check passes; the failed-checks Review row is covered by tests only, not seen on screen.

<!-- comment 2026-12-31T11:17:35.733Z -->

Pull request #878 opened: [Feature] Add To check and Running to the strip over main https://github.com/naeemba/dashboard/pull/878

<!-- comment 2026-12-31T11:52:20.849Z -->

Review loop on #878, now at 82126387c: ready to merge.

Fixed (all 4 review comments, none turned down):
- A long card title no longer hides the pull request's state; the title is cut instead (2423930fb).
- Each heading sticks over its own rows, so Review cards no longer scroll under 'Needs you' (352d4e792). The comment in chat-tasks.css now says why.
- A card with failed checks shows how long the checks have been failing, and To check is sorted by that age (e4011e932).
- Merged main in. It conflicted in README.md and docs/chat/README.md. Main now finds the review column by its pull request setting, which broke one test of this branch; the test and the docs follow it.

Tested: all CI checks pass on 82126387c, windows included. The two layout fixes have no automated test; they were looked at before and after in a demo app, in both looks.
Not seen in the app: a row reading 'checks failed' or 'ready to merge', and where Enter on a failed one goes. Tests only.
No cards were made.

For the person:
- Review the pull request: it asks for a human review.
- In a very narrow main pane (about 155px) a row keeps its state and loses its title, so two cards look the same until you hover. At 346px all of it shows. Left as it is.
- The pull request's screenshots are from before these fixes; newer ones are in /tmp/strip-shots-a8722abf/ on this machine.

<!-- comment 2026-12-31T11:52:24.628Z -->

Review passed: Pull request #878 is ready to merge: all 4 review comments are fixed, main is merged in and CI passes. It still needs the person's review; a row with failed checks was tested but never seen in the app.

<!-- comment 2026-12-31T11:53:03.345Z -->

Pull request #878 merged: [Feature] Add To check and Running to the strip over main https://github.com/naeemba/dashboard/pull/878
