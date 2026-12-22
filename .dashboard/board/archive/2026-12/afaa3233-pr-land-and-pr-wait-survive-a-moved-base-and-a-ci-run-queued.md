---
id: afaa3233-ec6b-4533-9c38-3fac42a3b7e4
title: pr land and pr wait survive a moved base and a CI run queued behind one runner
column: Done
order: 16.945273631840795
priority: high
parent: null
branch: pr-land-and-pr-wait-survive-a-moved-base-an
pullRequest: 667
createdAt: 2026-12-19T15:59:45.468Z
updatedAt: 2026-12-19T20:55:38.775Z
finishedAt: 2026-12-19T20:55:38.775Z
---

Three reports from new-crm's main (friction log, 12-18 and 12-19), all on a repository with one self-hosted CI runner:

1. abfd50fc: several pr lands running in parallel. When one merges, the others exit 1 with "GraphQL: Base branch was modified ... gh refused to merge" instead of re-noting the head and waiting again. 4 of 6 lands died this way. Expected: treat a moved base like a moved head, or serialize lands in the app.
2. bc5ab2a2: pr land on new-crm #1578 timed out twice at 2h. Each time main moved, it merged main into the branch and pushed, which put CI at the back of the single runner's queue (10+ runs), so the PR never reached the front. A land could skip the re-merge when the branch is already mergeable and not conflicting, or merge main only once CI has passed.
3. 8743202f: pr wait exits 1 with "no checks reported a minute on" when the workflow run exists but is queued behind the runner (gh run list shows it queued on the head sha). It should treat a queued run as started and keep waiting. The agent misread it as "CI never triggered" and toggled draft/ready, which cancelled and requeued the run.

Done when: a land whose base moves re-waits instead of failing; a land does not re-merge a mergeable branch just because main moved; pr wait keeps waiting on a queued run. Each with a test.

<!-- comment 2026-12-19T20:38:18.815Z -->

Pull request #667 opened: pr land survives a moved base and a re-merge, pr wait a queued run https://github.com/naeemba/dashboard/pull/667

<!-- comment 2026-12-19T20:55:38.745Z -->

Pull request #667 merged: pr land survives a moved base and a re-merge, pr wait a queued run https://github.com/naeemba/dashboard/pull/667
