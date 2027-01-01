---
id: b19b13d1-7bff-47f6-96bc-13fd391a1207
title: "Chat: the image and copy keys work in a subagent's sheet"
column: Ship
order: 2
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-the-image-and-copy-keys-work-in-a-suba
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T12:24:55.358Z
updatedAt: 2027-01-01T15:26:30.877Z
---

**What:** The sheet that shows a subagent's own conversation draws diagrams, images and code blocks, but hears only the arrows, Enter and Escape. The image key and the copy key work there too, so nothing in it needs the mouse.

**Done when:**
13. In the sheet that shows a subagent's own conversation, where no message is selected, the image key and the copy key step through everything the sheet shows, from the top.
20 (its part). The help dialog and docs/chat describe what this task adds.

**Not included:** selecting a message in the sheet; any other key of the chat.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** f49cbcb2-a87d-4bcd-a728-18a3d32f794b and b05eaff1-75e7-4a7c-af0f-e17db03f6188
