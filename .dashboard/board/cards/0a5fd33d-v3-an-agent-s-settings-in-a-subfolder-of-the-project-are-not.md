---
id: 0a5fd33d-ee94-4430-9228-9bd79e3ea47e
title: "v3: an agent's settings in a subfolder of the project are not closed"
column: Doing
order: 1
priority: medium
milestone: v3
parent: null
branch: v3-an-agent-s-settings-in-a-subfolder-of-th
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T17:22:41.497Z
updatedAt: 2026-12-26T15:58:39.456Z
---

Found with #782. Settings an agent writes in a subfolder, such as packages/api/opencode.json, are read by an OpenCode started there later, and may name commands. Only the project's own folder is closed. Look at every recipe, not OpenCode alone.
