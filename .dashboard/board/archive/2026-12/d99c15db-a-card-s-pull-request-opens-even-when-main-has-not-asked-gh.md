---
id: d99c15db-02ee-4a17-9d8d-94dbc7af4162
title: A card's pull request opens even when main has not asked gh about it since the restart
column: Done
order: 719
priority: low
parent: null
branch: a-card-s-pull-request-opens-even-when-main
pullRequest: 714
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-20T18:54:14.942Z
updatedAt: 2026-12-22T13:01:49.027Z
finishedAt: 2026-12-22T13:01:26.684Z
---

The card's window (267d7e0d) links a pull request through the address main holds from its last gh answer for the card's branch. A card that left the followed set before a restart (merged, a day in Done, Cancelled) has none, so its Pull request field shows #N · merged and Enter does nothing. Build the address from the project's web address (gh repo view --json url, or glab's) and the number instead, which also makes the manager queue's #N openable.

<!-- comment 2026-12-22T12:43:27.105Z -->

Pull request #714 opened: A card's pull request opens without a gh answer since the restart https://github.com/naeemba/dashboard/pull/714

<!-- comment 2026-12-22T13:00:37.003Z -->

Review loop converged, ready to merge. 1 round: 3 findings fixed (stale since comment, timer restore in test, shared forge timeout constant), none rejected or open. CI green on head ee1d8c1f0.

<!-- comment 2026-12-22T13:01:26.596Z -->

Pull request #714 merged: A card's pull request opens without a gh answer since the restart https://github.com/naeemba/dashboard/pull/714

<!-- comment 2026-12-22T13:01:48.854Z -->

Pull request #714 merged: A card's pull request opens without a gh answer since the restart https://github.com/naeemba/dashboard/pull/714
