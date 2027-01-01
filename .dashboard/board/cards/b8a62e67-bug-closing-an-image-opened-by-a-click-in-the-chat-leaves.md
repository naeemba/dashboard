---
id: b8a62e67-5155-4033-b887-1a5e58660eb5
title: "[Bug] Closing an image opened by a click in the chat leaves the keyboard nowhere"
column: Ship
order: 0
priority: high
parent: null
branch: bug-closing-an-image-opened-by-a-click-in-t
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2027-01-01T13:51:18.055Z
updatedAt: 2027-01-01T14:21:54.621Z
---

- **What happens:** you click an image in the chat while the keyboard is in the Claude prompt, then press Escape. The image closes, but the keyboard is not back in the prompt, and what you type next is lost. It should be back in the prompt.
- **How to see it:** put the keyboard in the Claude prompt, click an image in the chat, press Escape, type.
- **Cause:** the mouse press takes the keyboard off the prompt before the click opens the image, so closing gives it back to nothing.
- **Where:** src/renderer/chat/chat-screen-links.ts (the mousedown listener); the image opens in src/renderer/chat/chat-screen-click.ts.
- **Watch out:** card b05eaff1 fixes this for diagrams by preventing the mousedown default. Doing the same for images would stop them being dragged out of the chat.
- **Found in:** the demo app, while building card b05eaff1-75e7-4a7c-af0f-e17db03f6188.
