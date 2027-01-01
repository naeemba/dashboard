---
id: a8d327cc-1554-4c06-9bcc-0b20b8a6765d
title: "The first screenshot run in a new worktree fails: the Electron download counts in its one-minute limit"
column: Cancelled
order: 59
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T00:44:57.317Z
updatedAt: 2027-01-01T17:05:47.599Z
finishedAt: 2027-01-01T17:05:47.599Z
---

Found in stage 1.3 (#762). scripts/performance/screenshot.mjs starts its one-minute limit before Electron's binary is there, so in a new worktree it can end with 'no DevTools port'. Fetch the binary first, outside the limit, and say so while it downloads.

<!-- comment 2027-01-01T17:05:39.933Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. Not true as written: the script needs a build first, and that build already puts Electron in the shared cache.
