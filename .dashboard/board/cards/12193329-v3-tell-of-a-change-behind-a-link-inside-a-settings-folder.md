---
id: 12193329-0b54-4e7f-935a-d9995468a96c
title: "v3: tell of a change behind a link inside a settings folder that was there when the agent started"
column: Doing
order: 2
priority: high
milestone: v3
parent: null
branch: v3-tell-of-a-change-behind-a-link-inside-a
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T09:50:43.260Z
updatedAt: 2026-12-25T10:24:26.545Z
---

Left out of b628ce34, and in Known gaps of docs/sandbox/README.md. A project tracks .claude/settings.json -> ../notes/x.json. An agent started there can write notes/x.json, and nothing is told: only links that a commit replaced while the agent ran are followed. Likely fix: run readBehind (src/main/sandbox/settings-behind.ts) on every closed settings folder at the start and after each turn, or close what the links lead to at the start.

<!-- comment 2026-12-25T09:51:37.046Z -->

To be done before agents run in the sandbox by default: it is the same gap as b628ce34, reached by starting a new agent.
