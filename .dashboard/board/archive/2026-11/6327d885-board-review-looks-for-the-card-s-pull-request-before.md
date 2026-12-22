---
id: 6327d885-9d94-4f0d-bad2-a315da0d1efa
title: board review looks for the card's pull request before refusing
column: Done
order: 646
priority: low
parent: null
branch: board-review-looks-for-the-card-s-pull-requ
pullRequest: 337
createdAt: 2026-11-19T09:35:26.263Z
updatedAt: 2026-11-19T10:51:52.898Z
finishedAt: 2026-11-19T10:51:52.898Z
---

Just after a worker opens its PR, board review refuses 'has no pull request on <branch> yet' (review-flow.ts ~347) because the app's follow has not yet moved the card to Review; board set --pull-request does not help while the card is in Doing (found on #334). Run the card's follow (card.follow) for that card before deciding to refuse, so a PR that exists is found. Ship after #334 merges: it changes the same refusal text.

<!-- comment 2026-11-19T10:37:52.976Z -->

Pull request #337 opened: board review looks for the card's pull request before refusing https://github.com/naeemba/dashboard/pull/337

<!-- comment 2026-11-19T10:50:49.719Z -->

PR #337 review loop: converged, ready to merge. 1 round, floor-addressed: 2 low findings (refused-follow test in review-flow.test.ts, card.follow callers line in docs/actions/README.md) fixed in 0c1c9922, no re-review after. No conflict with main. CI 5/5 passed on head 0c1c9922.

<!-- comment 2026-11-19T10:51:52.871Z -->

Pull request #337 merged: board review looks for the card's pull request before refusing https://github.com/naeemba/dashboard/pull/337
