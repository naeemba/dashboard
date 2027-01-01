---
id: 10ebe318-fbae-4e60-b7b0-12b37e5e2998
title: Agents are told that the chat draws mermaid blocks
column: Ship
order: 1
priority: medium
milestone: Chat diagrams
parent: null
branch: agents-are-told-that-the-chat-draws-mermaid
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-31T12:24:48.513Z
updatedAt: 2027-01-01T13:18:44.098Z
---

**What:** Agents only use diagrams well if they know the chat draws them. Each one whose conversation is drawn as a chat gets a sentence or two saying so, with advice on size, direction and colours.

**Done when:**
14. Every agent whose conversation the app draws as a chat is told, in a sentence or two: a `mermaid` block in a chat message is drawn as a diagram, and nowhere else in the app; keep one to about 15 boxes, top to bottom, with an overview first and one diagram per part when there is more; set no colours; to change a diagram, write the whole of it again. A test holds this for both places the app keeps such texts: Claude's (`src/main/workers/dispatch.ts`) and every other agent's (`src/main/agents/instructions/agent-instructions.ts`).
15. A Claude worker running in a terminal is not told, since a terminal shows the code.
16. This is advice. A larger diagram, or one with colours, is still drawn.
20 (its part). The help dialog and docs/chat describe what this task adds, where the docs describe what agents are told.

**Not included:** refusing or changing a diagram that ignores the advice.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** f49cbcb2-a87d-4bcd-a728-18a3d32f794b
