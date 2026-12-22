---
id: e491c4f8-cae0-4297-8094-ad519bb3836e
title: Stop the old scope when a shell restarts (pty:restart) or a kept shell is not adopted on restore
column: Done
order: 16.303482587064675
priority: high
parent: null
branch: work-board-card-e491c4f8-cae0-4297-8094-ad5
pullRequest: 260
createdAt: 2026-11-09T13:06:33.171Z
updatedAt: 2026-11-09T20:55:16.065Z
finishedAt: 2026-11-09T20:55:16.065Z
---

Left by #257 (docs/processes open questions). (1) A shell started again through pty:restart gets a new scope and the old one keeps running. (2) A kept shell that pane.restore does not adopt is killed but its scope is never stopped. Both leave a dev server or watcher running. Route both through the same stopScope port pane.close and project.close use, through the pane actions (actions-rule-1); decision tests; hand check on throwaway scopes only. Docs: docs/processes, history.

<!-- comment 2026-11-09T13:20:48.441Z -->

Shipped in #260: pane.restart (Enter on an exited pane, and a dispatch starting a shell over) stops the old shell's scope; pane.restore stops the scope of a kept shell it kills. In-app hand check on throwaway scopes not done.

<!-- comment 2026-11-09T20:55:16.065Z -->

Pull request #260 merged: Stop the old scope when a shell restarts or a kept shell is not taken back https://github.com/naeemba/dashboard/pull/260
