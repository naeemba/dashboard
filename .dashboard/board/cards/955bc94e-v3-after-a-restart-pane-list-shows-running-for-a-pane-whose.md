---
id: 955bc94e-d6be-486b-9fd4-761c32ee1e6b
title: "v3: after a restart, pane list shows running for a pane whose agent was stopped"
column: Backlog
order: 67
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T17:22:49.904Z
updatedAt: 2026-12-25T17:22:49.904Z
---

Found with #782, for every agent of the runner: main would wait for a worker that is not working. Reproduce with the stand-in agent, then fix where the state is read back.
