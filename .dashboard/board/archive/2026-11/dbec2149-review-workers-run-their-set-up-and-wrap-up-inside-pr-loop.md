---
id: dbec2149-f60c-42b3-ad71-92c54df0d5d4
title: Review workers run their set-up and wrap-up inside pr-loop
column: Done
order: 16.562189054726367
priority: high
parent: null
branch: review-workers-run-their-set-up-and-wrap-up
pullRequest: 382
createdAt: 2026-11-26T08:23:58.303Z
updatedAt: 2026-11-26T09:00:26.270Z
finishedAt: 2026-11-26T09:00:26.270Z
---

Retro 2026-11-26: all 12 kamandsystem review workers ran the same fixed sequence by hand around the loop: cmp check of the installed workflow copy, gh pr ready --undo plus a 'Review loop started' comment, board show, Workflow, git fetch plus diff, 'Review loop finished' comment, pr wait, a tail of its output, board comment, a lookup to load SendMessage, then SendMessage. 7 of 12 also armed a fallback ScheduleWakeup nobody asked for (one fired early and re-armed). About 6 avoidable turns per review, ~70 across the 12. Move the deterministic steps (draft toggle, start and finish comments, the CI wait) into pr-loop.js or the review dispatch, so the worker only judges the rounds against the card. pr wait prints its verdict as its last line, so no tail is needed. The review prompt says the Workflow notifies on completion, so no ScheduleWakeup. Evidence: /tmp/retro2/29-*.txt lines 26-52, 04-*.txt 32-35.

<!-- comment 2026-11-26T08:40:04.585Z -->

Pull request #382 opened: Review workers run the loop's set-up and wrap-up in two fixed calls https://github.com/naeemba/dashboard/pull/382

<!-- comment 2026-11-26T08:58:23.948Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed at low), 4 findings fixed, 0 rejected, none open: set-up read a failed draft-flag lookup as 'was a draft' (now only a true flag counts); an unread flag is read again at close before gh pr ready; comments still said /pr-loop posts the finish comment; a test variable named any. Commits 38b17f56, df3dfb45 (final check accepted). No conflict with main. CI passed on df3dfb45. Scope unchanged from the card.

<!-- comment 2026-11-26T09:00:26.242Z -->

Pull request #382 merged: Review workers run the loop's set-up and wrap-up in two fixed calls https://github.com/naeemba/dashboard/pull/382
