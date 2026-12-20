---
id: 057e092b-9786-4e57-9be3-20cbcbf1e86f
title: Make switching to the manager tab as quick as a project tab
column: Cancelled
order: 14
priority: low
parent: null
pullRequest: 314
updatedAt: 2026-11-16T14:49:19.936Z
finishedAt: 2026-11-16T14:49:19.936Z
---

Measured: Ctrl+1 is 88-184 ms input-to-paint vs 24-72 ms for project tabs; handler 27-37 ms. Where: src/renderer/manager/manager-view.ts:492 list.replaceChildren every render, each row reading the live xterm buffer. Fix (small): build rows once, update changed ones. Rerun: measure.mjs keys. From profiling card dca04e6f, docs/performance/history.md 2026-11-02.

<!-- comment 2026-11-16T12:19:03.519Z -->

From main-dashboard: measure before and after (CPU or frame time, or switch latency for the tab card), and put the numbers in the PR. Fix it at the root. Tests must be Windows-safe. Do not bump the version.

<!-- comment 2026-11-16T13:09:07.880Z -->

Pull request #314 opened: Keep the manager's rows between draws, so Ctrl+1 stops rebuilding the page https://github.com/naeemba/dashboard/pull/314

<!-- comment 2026-11-16T13:09:09.611Z -->

PR #314. Rows are now kept between draws. Ctrl+1 median went 88 to 80 ms and the handler 29-30 to 21-23 ms; Ctrl+2 to alpha stayed at 48 ms. Parity is not reached: the GPU re-rasters the manager's text on each arrival (~16 ms) because hidden pages lose their tiles. Keeping the manager painted while hidden brought Ctrl+1 to 56 ms but alpha to 56 ms, so that is a separate decision, written up in docs/performance/history.md.

<!-- comment 2026-11-16T13:23:20.784Z -->

Review loop converged, ready to merge. 1 round: merged main in (cd6b9ea4, conflicts in the card file and docs/performance/README.md resolved), 3 nit findings fixed in 27fcc495 (sameItems moved to src/shared/app/same-items.ts and reused by chat-transcript, a comment moved in manager-view.ts, a blank line in performance history). Nothing open. CI: 5/5 passed on head 27fcc495. The last nit commit had no re-review.

<!-- comment 2026-11-16T14:49:01.489Z -->

Cancelled by the user: #314 closed unmerged (88 → 80 ms median). Follow-up experiment carded.

<!-- comment 2026-11-16T14:49:09.469Z -->

Pull request #314 closed without merging: Keep the manager's rows between draws, so Ctrl+1 stops rebuilding the page https://github.com/naeemba/dashboard/pull/314; back to Doing
