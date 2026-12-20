---
id: 7bd82aca-db72-4087-876b-b0cd16be42b5
title: Decide whether the review agent may merge without a person
column: Cancelled
order: 9
priority: medium
parent: null
updatedAt: 2026-11-16T09:29:54.824Z
finishedAt: 2026-11-16T09:29:54.824Z
---

review.ts:117-131 runs gh pr merge itself once pr-loop converges. Alternative: stop at converged, list it on needs-you, merge with one key; per-project setting for auto-merge. Opinion. (docs/review/2026-11-01.md W3)

<!-- comment 2026-11-16T09:29:47.746Z -->

Settled by #291: review.autoMerge, off by default, overridable per project in projects.yaml.
