---
id: 062baa4f-98a7-414b-9d76-41c37862ca30
title: "Manager: the status line shows the usage-limit hold and how many starts are held"
column: Done
order: 598
priority: medium
parent: null
branch: manager-the-status-line-shows-the-usage-lim
pullRequest: 702
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-21T15:26:56.850Z
updatedAt: 2026-12-22T11:03:05.817Z
finishedAt: 2026-12-22T11:02:49.222Z
---

Card 3 of the manager redesign (research comment on card a6f82c29). Put "usage limit until 4:40pm" and "N starts held: budget / cap" on the status line (#690), from the usage-limit state and the pane queue the Queues section already reads. Each part leaves the line when it no longer holds. The rule for what the line says in the status-line module with a test (workflow-rule-2). Docs: docs/manager/README.md.

<!-- comment 2026-12-22T10:48:43.964Z -->

Pull request #702 opened: Manager status line shows the usage-limit hold and the starts a gate holds https://github.com/naeemba/dashboard/pull/702

<!-- comment 2026-12-22T10:49:02.780Z -->

Pull request #702 opened: Manager status line shows the usage-limit hold and the starts a gate holds https://github.com/naeemba/dashboard/pull/702

<!-- comment 2026-12-22T11:01:22.509Z -->

Review loop converged in 1 round, ready to merge. Fixed: README's gateOf now exists in actions/pane/queue.ts (88a134b3b); BudgetReading.limit renamed usageLimit (5b905c34b); QueueWaits.gate typed from HoldKind (3c6f73b27). Nothing open; CI green on the head commit.

<!-- comment 2026-12-22T11:02:48.686Z -->

Pull request #702 merged: Manager status line shows the usage-limit hold and the starts a gate holds https://github.com/naeemba/dashboard/pull/702

<!-- comment 2026-12-22T11:03:05.743Z -->

Pull request #702 merged: Manager status line shows the usage-limit hold and the starts a gate holds https://github.com/naeemba/dashboard/pull/702
