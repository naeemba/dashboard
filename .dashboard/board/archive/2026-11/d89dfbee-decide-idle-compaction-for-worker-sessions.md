---
id: d89dfbee-cea5-496e-b694-3436d161d4af
title: Decide idle compaction for worker sessions
column: Done
order: 664
priority: low
parent: null
branch: decide-idle-compaction-for-worker-sessions
pullRequest: 420
createdAt: 2026-11-27T11:54:30.473Z
updatedAt: 2026-11-27T13:36:35.584Z
finishedAt: 2026-11-27T13:36:35.584Z
---

From docs/research/claude-releases-2026-09-27-to-11-27.md. Claude Code 2.1.299 compacts an idle conversation over 200K tokens after about 54 minutes; "idleCompaction": false turns it off. A paused worker waiting on CI or a review loop can come back compacted, losing detail mid-task. Do: confirm the setting in the docs; then set idleCompaction false for worker sessions through appSessionSettings (src/main/workers/dispatch.ts, as workers-decision-12 did for denyInsteadOfPrompting), leaving main's as Claude Code's default. Test beside dispatch.test.ts; one line in the workers decision.

<!-- comment 2026-11-27T13:04:30.847Z -->

Overlap: PR #419 (Pane pool cap per project) also edits src/main/workers/dispatch.ts, dispatch.test.ts, docs/workers/decisions.md and history.md. Different hunks: #419 changes mainPrompt's pane-start usage and workers-decision-11; this card changes appSessionSettings (line ~76), adds a test in the appSessionSettings describe, and a bullet under workers-decision-12. Likely only a history.md append conflict.

<!-- comment 2026-11-27T13:09:33.669Z -->

Pull request #420 opened: Turn idle compaction off for worker sessions https://github.com/naeemba/dashboard/pull/420

<!-- comment 2026-11-27T13:28:49.271Z -->

Review loop: 1 round, floor-addressed; CI green on head c1a2c2a5. Converged, ready to merge, with one open choice: the reviewer asked for idle compaction to be its own decision (workers-decision-14); that fix (3ba995cc) was reverted for citing Claude Code 2.1.290 instead of 2.1.299, so the branch keeps the card's one bullet under workers-decision-12. Accepted fix 483f99fe: dispatch.ts comment reorder, chat-sessions.ts comment names idle compaction. Step 1 printed 'was ready'; PR marked ready again.

<!-- comment 2026-11-27T13:36:35.552Z -->

Pull request #420 merged: Turn idle compaction off for worker sessions https://github.com/naeemba/dashboard/pull/420
