---
id: 9fc375b2-2b5b-49df-b522-50b382894992
title: App does the review loop's draft and 'started' comment
column: Done
order: 447
priority: medium
parent: null
branch: app-does-the-review-loop-s-draft-and-starte
pullRequest: 527
createdAt: 2026-12-02T11:22:24.125Z
updatedAt: 2026-12-03T12:28:31.232Z
finishedAt: 2026-12-03T12:28:31.232Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #7: 17 review sessions run the same step: read isDraft, pr ready --undo, gh pr comment 'Review loop started…'. The app starts the review (review-flow.ts startReview), so it can mark the draft and post the comment before the agent's first turn; pr-loop.md steps 1-2 then drop. src/main/ship/review-flow.ts, ~/.claude/commands/pr-loop.md.

<!-- comment 2026-12-03T12:05:08.995Z -->

Pull request #527 opened: App marks a GitHub review's draft and posts its start comment https://github.com/naeemba/dashboard/pull/527

<!-- comment 2026-12-03T12:26:20.795Z -->

Review loop converged, ready to merge: floor-addressed after 3 rounds, 7 findings addressed, 0 rejected, commits ba19e374 c9fbb75b 28d0e802 610271c1, final check accepted both last commits, CI green on 610271c1. Design change from round 1: the draft is marked outside the worktree queue and the start comment is posted once the review agent has started, not before its first turn. pr-loop.md steps 1-2 (outside this repo) are still to drop.

<!-- comment 2026-12-03T12:28:31.193Z -->

Pull request #527 merged: App marks a GitHub review's draft and posts its start comment https://github.com/naeemba/dashboard/pull/527
