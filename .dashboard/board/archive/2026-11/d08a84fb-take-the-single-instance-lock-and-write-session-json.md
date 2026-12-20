---
id: d08a84fb-ae8a-49e5-81f7-1ac8223895d9
title: Take the single-instance lock and write session.json atomically
column: Done
order: 152
priority: medium
parent: null
pullRequest: 175
updatedAt: 2026-11-02T09:42:16.413Z
finishedAt: 2026-11-02T09:42:16.413Z
---

No requestSingleInstanceLock; session.json and recents use plain writeFileSync, and a damaged session.json reads as empty. Use the lock (let --user-data-dir through), replaceFile, and flush notes on beforeunload. Cost small. (docs/review/2026-11-01.md R3)

<!-- comment 2026-11-01T20:46:57.620Z -->

Correction from the review's PR loop: flushing notes on beforeunload is not needed; drop that part.
