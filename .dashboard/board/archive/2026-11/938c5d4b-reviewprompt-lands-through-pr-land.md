---
id: 938c5d4b-f42c-4200-b4c5-2aaae9899778
title: reviewPrompt lands through pr land
column: Cancelled
order: 18
priority: low
parent: null
createdAt: 2026-11-16T00:51:22.870Z
updatedAt: 2026-11-24T19:58:07.236Z
finishedAt: 2026-11-24T19:58:07.236Z
---

Follow-up from #295. With review.autoMerge on, the review prompt (src/main/ship/review.ts) spells out its own wait-then-merge. Have it call `pr land <n>` instead, so there is one landing path. Do not bump the version.
