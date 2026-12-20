---
id: b0234b28-528e-49a0-9143-b42252a64e50
title: Pull request status on the Ship card, found from the branch through gh
column: Done
order: 211
priority: medium
parent: null
branch: work-board-card-b0234b28-528e-49a0-9143-b42
pullRequest: 266
updatedAt: 2026-11-09T20:55:21.480Z
finishedAt: 2026-11-09T20:55:21.480Z
---

For each card with a branch and no pull request number, gh pr list --head <branch> finds the number and stores it on the card. For each card with a number, poll gh pr view (state, mergeable, checks, review decision) about once a minute and show one glyph on the card: checks running, checks failed, approved, mergeable, merged. A merged pull request is recorded on the card and never polled again. Open: whether a merged pull request moves the card to Done by itself or only marks it.

<!-- comment 2026-11-09T20:55:21.480Z -->

Pull request #266 merged: A card shows its pull request's checks and review as one glyph https://github.com/naeemba/dashboard/pull/266
