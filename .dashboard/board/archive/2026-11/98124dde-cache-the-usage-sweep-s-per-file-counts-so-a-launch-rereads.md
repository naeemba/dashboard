---
id: 98124dde-cffe-4391-b5c1-3ef7efa88b6a
title: Cache the usage sweep's per-file counts so a launch rereads only changed session logs
column: Done
order: 328
priority: medium
parent: null
branch: cache-the-usage-sweep-s-per-file-counts-so
pullRequest: 401
createdAt: 2026-11-26T12:13:44.127Z
updatedAt: 2026-11-26T14:11:32.290Z
finishedAt: 2026-11-26T14:11:32.290Z
---

From the Rust review (/tmp/rust-review.md section 4) and docs/performance/history.md:181-207. The usage sweep (src/main/usage/usage-store.ts) rereads about 4.6 GB of session logs on every launch: 14-17 CPU-seconds on its worker thread. history.md:205 already names the fix: save per-file counts in userData, keyed by path, size and mtime, and reread only a file that changed or is new (an appended log rereads from where it left off, or whole if simpler). Totals must equal the uncached sweep's: a test comparing the two on a fixture folder. Record the before/after launch CPU in history.md.

<!-- comment 2026-11-26T13:22:08.614Z -->

Pull request #401 opened: Save the usage sweep's per-file counts so a launch rereads only changed logs https://github.com/naeemba/dashboard/pull/401

<!-- comment 2026-11-26T14:04:51.412Z -->

Review loop converged, ready to merge. 2 rounds (floor-addressed): round 1 fixed 6 findings in 62f4c25e (medium: a log shrunk to no whole line kept and re-saved its old count, now forgotten before reading; save only when bytes changed; load/save schedule in its own tested function; measure.mjs passes the counts file; countsFile rename; usage README consistency), round 2 fixed stale 'first launch reads every log' wording in manager README and two comments (c160bac5, final check accepted). Nothing open, no conflicts, CI passed on c160bac5. Card scope and design unchanged.

<!-- comment 2026-11-26T14:11:32.263Z -->

Pull request #401 merged: Save the usage sweep's per-file counts so a launch rereads only changed logs https://github.com/naeemba/dashboard/pull/401
