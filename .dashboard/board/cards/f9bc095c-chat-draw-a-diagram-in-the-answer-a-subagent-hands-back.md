---
id: f9bc095c-dcfa-4879-8c5b-9be4ace06d1d
title: "Chat: draw a diagram in the answer a subagent hands back"
column: Ship
order: 0
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-draw-a-diagram-in-the-answer-a-subagen
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-31T15:08:24.507Z
updatedAt: 2027-01-01T14:44:10.670Z
---

- **What happens:** a subagent can send its final answer through the `SubagentHandback` tool. Its sheet shows that answer as a tool line, so a `mermaid` block in it stays plain text. The same block in an ordinary message of that subagent is drawn.
- **What should happen:** the handed-back answer is shown as the message it is, with its diagram drawn, by the same code #884 (card f49cbcb2) added.
- **Done when:** a handed-back answer with a `mermaid` block shows the picture in the subagent's sheet, with a screenshot in the pull request.
- **After:** #884 is merged.
- **Found in:** a demo app, while checking pull request #884.
