---
id: a75c0700-4b1f-4700-9c24-a3fc9ad6b5c0
title: Pane queue keeps an entry whose card file briefly fails to parse
column: Done
order: 336
priority: low
parent: null
branch: pane-queue-keeps-an-entry-whose-card-file-b
pullRequest: 410
createdAt: 2026-11-26T16:50:47.524Z
updatedAt: 2026-11-27T11:36:34.142Z
finishedAt: 2026-11-27T11:36:34.142Z
---

Left open by #408's review. pane-pool.ts:123 drops a queued entry as 'not on the board' when its card file fails to parse for a moment (for example mid-write during a board sync), so a queued ship silently vanishes. Fix only in the drain's readiness read: an unreadable card holds the entry, it does not drop it; queueRefusal and withdrawnColumn keep their board. The final check reverted a broader attempt (4485d81e) for nulling the board there too.

<!-- comment 2026-11-27T11:24:26.783Z -->

Pull request #410 opened: Hold a queued ship while its card file does not parse https://github.com/naeemba/dashboard/pull/410

<!-- comment 2026-11-27T11:34:56.540Z -->

Review loop: converged, ready to merge. 1 round, 2 low findings fixed (7645bce1, 8cd6118a): withdraw test now uses a move that refuses while a card file is broken, as the real one does; the parse-failure wait now applies only to entries with a card, so a cardless ship still gets its 'no card was queued' refusal. Nothing rejected or open, no conflicts, CI green on the head commit. The PR description's 'a withdrawal still puts the card back' does not hold while a card file is broken.

<!-- comment 2026-11-27T11:36:34.085Z -->

Pull request #410 merged: Hold a queued ship while its card file does not parse https://github.com/naeemba/dashboard/pull/410
