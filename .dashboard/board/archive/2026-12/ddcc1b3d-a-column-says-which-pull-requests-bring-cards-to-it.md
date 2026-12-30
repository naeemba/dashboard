---
id: ddcc1b3d-5e99-4f65-92be-d3c79856706b
title: A column says which pull requests bring cards to it
column: Done
order: 833
priority: high
milestone: v3/column workflows
parent: null
branch: a-column-says-which-pull-requests-bring-car
pullRequest: 848
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:53:28.733Z
updatedAt: 2026-12-30T01:02:59.212Z
finishedAt: 2026-12-30T01:02:59.212Z
---

Three optional settings on a column: cards come here when their pull request opens, when it merges, and when it is closed without merging.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 16. A column can say that cards come to it when their pull request opens, when it merges, and when it is closed without merging. At most one column has each. With none, a pull request moves nothing. Each moves the card once, so a card you move on afterwards stays there. The two exceptions of today stay: an open pull request always takes its card out of a finished column, and a closed one moves its card only from the column for open ones or a finished one. A cancelled card is not followed.
- 17. A pull request that opens or closes during a run moves nothing until the run ends. If the result moves the card, that move is the only one. Example: Doing passes to QA, so the card goes to QA and not to Review, though its pull request is open.
- 18. A merge ends the card's run and closes its worker, wherever the card goes. Cards that wait for this one start at the merge, or when it enters a finished or cancelled column without one.
- 19. Example: merged cards go to Ready to release, which is in progress. A person moves them to Released, which is finished, after a release.
- 8, the part on pull requests: with two apps on one board, the one that has the card's worktree starts the run.
- A board where any column has one of these settings follows them alone. A board with none goes on moving cards to Review, Done and Doing by name, until the last card of this milestone.
- 6: a card is in review when it is in the column open pull requests go to.

## Not included

- Taking out the moves by name.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

52f39deb-d1ed-4228-aeac-45f3a3f3a259 (Moving a card while its agent works asks: stop it, or let it finish)

<!-- comment 2026-12-29T22:57:02.113Z -->

For whoever builds this:
- Never copy the person's sign-in into a test copy of the app. scripts/performance/stage-screenshots.sh does that, so don't run it as it is. Use a script standing in for the model, with a dummy key.
- Disk and memory are short: /home has about 4 GB free, and /tmp is held in memory and counts toward the pane's 4 GB limit. Run one test copy at a time and remove your own when done.

<!-- comment 2026-12-29T23:26:03.809Z -->

Built and pushed at 215571e6d on a-column-says-which-pull-requests-bring-car; no pull request yet, held on purpose until after the laptop's restart. pnpm check had two failures, a test pinning an old refusal text and a docs line over 100 wide; both are fixed, the test file and the commit hook pass, and the whole suite was not run again. Left to do: open the pull request against main with the spec table (6, 8, 16-19), after docs next-id board decision still answers 28. To say in it: the app was not run by hand, and taking out the moves by name is a later card.

<!-- comment 2026-12-29T23:54:48.901Z -->

Pull request #848 opened: Let columns say which pull requests bring cards to them https://github.com/naeemba/dashboard/pull/848

<!-- comment 2026-12-29T23:54:50.884Z -->

Follow-up, not in this branch: a board command run beside the app's own board sync can lose the app's write. updateCheckout in board-sync-git.ts puts the board's files back to HEAD while it fast-forwards; that is safe inside one process, but the app can read or write the board in that moment. Seen once in a test copy: a result's comment and its move to QA were lost with a board comment running beside it. The file is the same on main.

<!-- comment 2026-12-30T01:01:05.654Z -->

The review loop on #848 converged, ready to merge: 3 rounds, 15 findings addressed, 0 rejected, nothing open. main was merged in afterwards (95cd22525, one conflict in docs/board/decisions.md, both decisions kept) and CI passed on that commit. Two behaviours to know before landing: a merge keeps a worker that is not a column's run while it has background work running, since that may be the pr land that merged (requirement 18 says a merge closes the worker); and a merged card moved back before the column for merged ones counts as at work again, so cards queued --after it wait again and its worktree stays.

<!-- comment 2026-12-30T01:02:59.058Z -->

Pull request #848 merged: Let columns say which pull requests bring cards to them https://github.com/naeemba/dashboard/pull/848
