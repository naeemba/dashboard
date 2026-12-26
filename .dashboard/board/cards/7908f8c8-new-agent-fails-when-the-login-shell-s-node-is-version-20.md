---
id: 7908f8c8-b31e-49a7-a990-715e5fe995f1
title: "New Agent fails when the login shell's node is version 20: Promise.withResolvers is not a function"
column: Review
order: 21
priority: medium
milestone: v3
parent: null
branch: new-agent-fails-when-the-login-shell-s-node
pullRequest: 811
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T23:10:18.642Z
updatedAt: 2026-12-26T12:15:52.907Z
---

Found while testing the welcome screen (#800). With Node 20 as the login shell's node, New Agent fails with 'Promise.withResolvers is not a function', though the welcome screen says the agent is ready. Promise.withResolvers needs Node 22.

Done when: New Agent works with Node 20, or the app says before the start which Node version is needed and the welcome screen does not call the agent ready.

<!-- comment 2026-12-26T12:15:52.819Z -->

Pull request #811 opened: Name the Node version agents need, before one starts https://github.com/naeemba/dashboard/pull/811
