---
id: f10e7782-0cc3-4f8b-9b8c-c142d7e38b96
title: "Manager: the status line folds in the queue's running and held starts; decide on the Queues section"
column: Done
order: 603.5
priority: medium
parent: null
branch: manager-the-status-line-folds-in-the-queue
pullRequest: 706
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-21T15:27:40.627Z
updatedAt: 2026-12-22T11:32:06.256Z
finishedAt: 2026-12-22T11:31:49.008Z
---

Card 11 of the manager redesign (research comment on card a6f82c29). The status line gets an expandable row with the pane queue's running and held starts and why each waits (what the Queues section shows now). Then decide whether the Queues section is still needed for history: if it is only a duplicate, propose its removal in the PR and ask (main asks the user before landing a removal). Keyboard first, help (keys-rule-2), the rule in a module with a test (workflow-rule-2). Docs: docs/manager/README.md.

<!-- comment 2026-12-22T11:13:44.069Z -->

Pull request #706 opened: Status line unfolds the queue's waiting and running starts and jobs https://github.com/naeemba/dashboard/pull/706

<!-- comment 2026-12-22T11:14:02.776Z -->

Pull request #706 opened: Status line unfolds the queue's waiting and running starts and jobs https://github.com/naeemba/dashboard/pull/706

<!-- comment 2026-12-22T11:31:00.505Z -->

Review loop converged, ready to merge. 1 round, 3 findings fixed, none rejected: Alt+Q on an empty queue now refuses with a notice (77e06d8d1); the mark piece and waits text are shared with the Queues view (24e6b5134); 'waiting' is back in the manager blurb (ace7625ed). Main was merged in twice (28d267db3, 8df7b51b7); the second merge fixed README.md and help.ts by hand, combining the failed-job and near-cap needs with the queue fold, and dropped a duplicate listedJobs import. CI is green on 8df7b51b7. The Queues section is kept (manager-decision-8), so there is no removal to approve.

<!-- comment 2026-12-22T11:31:48.888Z -->

Pull request #706 merged: Status line unfolds the queue's waiting and running starts and jobs https://github.com/naeemba/dashboard/pull/706

<!-- comment 2026-12-22T11:32:06.163Z -->

Pull request #706 merged: Status line unfolds the queue's waiting and running starts and jobs https://github.com/naeemba/dashboard/pull/706
