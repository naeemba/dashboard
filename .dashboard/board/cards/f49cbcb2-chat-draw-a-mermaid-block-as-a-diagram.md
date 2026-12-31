---
id: f49cbcb2-a87d-4bcd-a728-18a3d32f794b
title: "Chat: draw a mermaid block as a diagram"
column: Ship
order: 3
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-draw-a-mermaid-block-as-a-diagram
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-31T12:24:34.272Z
updatedAt: 2026-12-31T14:06:44.889Z
---

**What:** A `mermaid` code block in a finished chat message is drawn as a diagram with Pele (MIT, 1.13.0), its links and images turned off. Only one module of ours knows Pele, so it can be replaced by Mermaid 13. When a diagram cannot be drawn, its code stays with the reason under it.

**Done when:**
1. In a finished message, a code block marked `mermaid` is shown as a diagram instead of code. This holds on main's screen, a worker's and the manager's, and for every agent the app can run.
2. While the message is still being written, the block is shown as code.
3. It works wherever the chat draws an agent's finished Markdown: replies, plans, and reports and subagent messages once unfolded. A conversation reopened later shows its diagrams again.
4. A message with several diagrams shows each one correctly, in its place in the text.
5. A diagram wider than the message shrinks to fit its width. A small one is not enlarged.
6. If the chat was at its end before a diagram appeared, it is still at its end afterwards.
7. Diagrams use the theme's colours and font. Switching between light and dark recolours the ones already on screen.
8. If the text has a mistake, is over the library's limits, or is a kind it does not know, the code block stays, with the reason under it as plain text, and the line number when there is one. The rest of the message is not affected.
9. If the library itself fails to load, the code block stays, and the reason is shown the same way. The reason says that restarting the app may help.
12. A diagram has the same copy button as a code block, and the copy key (Alt+C) reaches it in the same way. Both copy the Mermaid text exactly as the agent wrote it.
17. A diagram cannot run code, load anything from the internet or open a link. Tests hold this with one hostile diagram of each kind: a script tag, an image with an error handler, a `javascript:` link, a web link, a click callback, a remote image, a remote style, text that turns the library's safety off, and text that tries to break out of the SVG.
18. The window's Content-Security-Policy does not change.
19. The library is not loaded until the first diagram is drawn.
20 (its part). The help dialog and docs/chat describe what this task adds, and the chat's docs record the decision for Pele.
Also from the spec: a tall diagram is not shortened to fit the screen; colours an agent sets are left as they are; a `mermaid` block inside a paste box stays code; there is no setting to turn diagrams off. Try one diagram with Persian labels and report how it looks; if it is unreadable, that becomes its own card.

**Not included:** opening a diagram large, by key or click; telling agents about diagrams; the keys in a subagent's sheet. The manager's pages, the Files view, board cards and the /btw sheet keep showing the code.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** the spec's pull request, #881.
