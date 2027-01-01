---
id: b05eaff1-75e7-4a7c-af0f-e17db03f6188
title: "Chat: open a diagram large, and step through a message's pictures with the image key"
column: Ship
order: 2
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-open-a-diagram-large-and-step-through
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T12:24:41.523Z
updatedAt: 2027-01-01T13:19:10.989Z
---

**What:** A diagram in the chat opens over the app with the image key or a click. The image key, which today opens only a message's first picture, steps through all of them, images too, so an overview's part diagrams can be reached from the keyboard.

**Done when:**
10. The image key (Alt+I) opens the selected message's diagram over the app at its full size, shrunk only when it is wider than the window. One taller than the window scrolls, with the arrow and page keys too. Escape, Enter or a click closes it, and the keyboard goes back to where it was. A click on a diagram opens it too.
11. Pressing the image key again after closing opens the message's next picture, and starts over after the last. Diagrams and images come in the order they appear, then PDFs. Moving the selection starts from the first again.
20 (its part). The help dialog and docs/chat describe what this task adds: the help dialog says that the image key opens diagrams.

**Not included:** the keys in a subagent's sheet; zooming; saving a diagram as a picture file.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** f49cbcb2-a87d-4bcd-a728-18a3d32f794b
