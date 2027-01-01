---
id: f371e675-a79f-4481-b52d-ffb751a2cba3
title: "Screen host: a session stopped and started under one key may hear the old one's last messages"
column: Cancelled
order: 58
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T22:02:59.158Z
updatedAt: 2027-01-01T17:05:29.902Z
finishedAt: 2027-01-01T17:05:29.902Z
---

Seen by reading while fixing 31af3601, not reproduced. A screen's close sends `stop` and a new query can listen under the same key at once (src/main/workers/screen-host-client.ts, hostedQuery). What the host sent before it read the stop, an `ended` included, then reaches the new session's listener. Reproduce first: a test where the host says `ended` as the client closes and queries again. If it holds, main would read a worker screen just started as over.

<!-- comment 2027-01-01T17:05:22.897Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. True by reading, but it needs a session to end in one instant, and nobody has seen it.
