---
id: 5f9a45e1-5f96-4616-b841-d554e5aab214
title: 'Manager: a pull request whose checks failed is a need in "Needs you"'
column: Done
order: 589
priority: medium
parent: null
branch: manager-a-pull-request-whose-checks-failed
pullRequest: 691
createdAt: 2026-12-21T13:20:58.864Z
updatedAt: 2026-12-21T15:12:21.170Z
finishedAt: 2026-12-21T15:11:44.334Z
---

Card 4 of the manager redesign (research on card a6f82c29). The user decided 2026-12-21 that a PR ready to merge is NOT a need (merges go through main); only failed checks are.

Want: a card's pull request whose checks failed shows in Needs you with its project, number, title and age, oldest first with the rest; Enter goes to the card's pane if one works it, else opens the pull request. From the statuses the pull request sweep already holds (statusCheckRollup), no new `gh` calls. It leaves the list once the checks pass or the PR closes. The rule in the needs module with a test (workflow-rule-2). Ships right before the snooze card, so a red PR left on purpose can be snoozed. Docs: docs/manager/README.md.

<!-- comment 2026-12-21T14:59:19.646Z -->

Pull request #691 opened: A card's pull request whose checks failed is a need in Needs you https://github.com/naeemba/dashboard/pull/691

<!-- comment 2026-12-21T14:59:42.047Z -->

Pull request #691 opened: A card's pull request whose checks failed is a need in Needs you https://github.com/naeemba/dashboard/pull/691

<!-- comment 2026-12-21T15:10:58.437Z -->

Review loop converged in 1 round (floor-addressed): two doc fixes, board README now notes the status store's since timestamp and board:peek statuses (131240b55), root README manager bullet reflowed (e0a8364b3). Nothing open, no conflicts, CI green on the head commit. Converged, ready to merge.

<!-- comment 2026-12-21T15:11:44.271Z -->

Pull request #691 merged: A card's pull request whose checks failed is a need in Needs you https://github.com/naeemba/dashboard/pull/691

<!-- comment 2026-12-21T15:12:21.131Z -->

Pull request #691 merged: A card's pull request whose checks failed is a need in Needs you https://github.com/naeemba/dashboard/pull/691
