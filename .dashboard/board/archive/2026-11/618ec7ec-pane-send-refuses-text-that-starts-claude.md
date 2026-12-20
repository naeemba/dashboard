---
id: 618ec7ec-35a5-4357-a354-03ceae4ace49
title: pane send refuses text that starts claude
column: Done
order: 257
priority: medium
parent: null
branch: pane-send-refuses-text-that-starts-claude
pullRequest: 318
createdAt: 2026-11-17T12:20:59.850Z
updatedAt: 2026-11-17T12:49:36.340Z
finishedAt: 2026-11-17T12:49:36.340Z
---

Starting Claude by typing claude through pane send gives a worker none of the app settings and it never reports. Refuse it in pane send (refusal predicate exported where decided), pointing at pane run / --in, then drop the prompt line that says not to. Found by the md audit, 2026-11-17.

<!-- comment 2026-11-17T12:27:18.278Z -->

Pull request #318 opened: pane send refuses text that starts claude https://github.com/naeemba/dashboard/pull/318

<!-- comment 2026-11-17T12:47:57.869Z -->

PR #318 review loop: converged, ready to merge. 2 rounds: round 1 fixed 2 findings (800e0a7d: refuse claude only at a shell prompt, read sh -c bodies); round 2 fixed 1 low (b2ff2328: docs note that a program not reading input lets claude through; not re-reviewed). Card file restored to main's copy and main merged in, so it is out of the diff. No conflicts, nothing open. CI: 5/5 passed on b2ff2328.

<!-- comment 2026-11-17T12:49:36.317Z -->

Pull request #318 merged: pane send refuses text that starts claude https://github.com/naeemba/dashboard/pull/318
