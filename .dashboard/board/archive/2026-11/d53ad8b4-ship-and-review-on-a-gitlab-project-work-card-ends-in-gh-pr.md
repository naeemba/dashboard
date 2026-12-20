---
id: d53ad8b4-5ca9-49d4-9e38-c8b21ccf62ca
title: "Ship and review on a GitLab project: /work-card ends in gh pr create"
column: Done
order: 298
priority: medium
parent: null
branch: ship-and-review-on-a-gitlab-project-work-ca
pullRequest: 366
createdAt: 2026-11-24T11:27:37.339Z
updatedAt: 2026-11-24T21:01:42.936Z
finishedAt: 2026-11-24T21:01:42.936Z
---

/work-card ends with `gh pr create`, and the review after it (the pull request number on the card, the review sweep, pr land) goes through gh. On a project whose remote is GitLab (insta-experiences), the agent does the work, pushes, then gets 'none of the git remotes configured for this repository point to a known GitHub host'. The card stays in Doing with no pull request and no review. Fix: glab mr create and /mr-loop when the remote is a GitLab host, and record a merge request on the card the way a pull request is recorded. Issue: https://github.com/naeemba/dashboard/issues/354 Review: https://github.com/naeemba/dashboard/pull/353#discussion_r4679307570

<!-- comment 2026-11-24T19:59:39.819Z -->

This card is GitHub issue #354; the PR says Closes #354. #353 added the remote-not-origin work: build on its chosen remote; /mr-loop is in the claude-pr-loop repo, installed in ~/.claude.

<!-- comment 2026-11-24T20:17:16.385Z -->

Pull request #366 opened: Ship and review a GitLab project's card through glab and /mr-loop https://github.com/naeemba/dashboard/pull/366

<!-- comment 2026-11-24T21:00:14.638Z -->

PR #366 review loop: converged, ready to merge. 2 rounds, 7 findings addressed, 0 rejected, nothing open. Round 1: the forge is now read from the remote's host, the merge request's head is noted before the wait, main was merged in and a test fixed. Round 2: comments now say forge instead of gh, and an unused export was dropped. Final check accepted both last commits. CI passed on c42f75f1. No change to the card's scope or design.

<!-- comment 2026-11-24T21:01:42.908Z -->

Pull request #366 merged: Ship and review a GitLab project's card through glab and /mr-loop https://github.com/naeemba/dashboard/pull/366
