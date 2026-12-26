---
id: 0a5fd33d-ee94-4430-9228-9bd79e3ea47e
title: "v3: an agent's settings in a subfolder of the project are not closed"
column: Review
order: 7
priority: medium
milestone: v3
parent: null
branch: v3-an-agent-s-settings-in-a-subfolder-of-th
pullRequest: 817
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T17:22:41.497Z
updatedAt: 2026-12-26T16:13:10.954Z
---

Found with #782. Settings an agent writes in a subfolder, such as packages/api/opencode.json, are read by an OpenCode started there later, and may name commands. Only the project's own folder is closed. Look at every recipe, not OpenCode alone.

<!-- comment 2026-12-26T16:13:10.813Z -->

Pull request #817 opened: Tell of agents' settings that changed below the project's folder https://github.com/naeemba/dashboard/pull/817
