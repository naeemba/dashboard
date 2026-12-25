---
id: a8d327cc-1554-4c06-9bcc-0b20b8a6765d
title: "The first screenshot run in a new worktree fails: the Electron download counts in its one-minute limit"
column: Backlog
order: 49
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T00:44:57.317Z
updatedAt: 2026-12-25T00:44:57.317Z
---

Found in stage 1.3 (#762). scripts/performance/screenshot.mjs starts its one-minute limit before Electron's binary is there, so in a new worktree it can end with 'no DevTools port'. Fetch the binary first, outside the limit, and say so while it downloads.
