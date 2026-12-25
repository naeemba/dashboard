---
id: 0cade6c9-e3b5-409c-920f-1962e03e4d25
title: Folded and scrolled-out worker screens still repaint while you type
column: Doing
order: 6
priority: medium
parent: null
branch: folded-and-scrolled-out-worker-screens-stil
assignee: Naeem Baghi
agent: terminal 9
createdAt: 2026-12-22T22:26:45.056Z
updatedAt: 2026-12-25T22:02:38.915Z
---

The paint gate from #725 holds a Claude screen's paint only while it is under [hidden]. A folded worker (.pane.folded > .chat is display: none) and a worker scrolled out of the .workers column still run paint every 80 ms and reveal every frame, with markdown and innerHTML each time. Fold a worker mid turn and type in main on the same page: the renderer does its markdown work under every key you type. Fix: the IntersectionObserver chat-view.ts already has on the log becomes the gate's onScreen port (true until the first callback); closest('[hidden]') stays for seen() only. Issue: https://github.com/naeemba/dashboard/issues/726 Review: https://github.com/naeemba/dashboard/pull/725#discussion_r5024786561
