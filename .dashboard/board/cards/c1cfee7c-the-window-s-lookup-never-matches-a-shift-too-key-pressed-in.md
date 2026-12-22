---
id: c1cfee7c-6445-414f-ad39-c29b019511b9
title: The window's lookup never matches a Shift-too key pressed in the renderer
column: Doing
order: 1
priority: medium
parent: null
branch: the-window-s-lookup-never-matches-a-shift-t
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-22T12:18:06.729Z
updatedAt: 2026-12-22T12:36:14.878Z
---

mapShortcut (src/shared/keys/lookup.ts:78) builds the Shift-less input as { ...input, shiftKey: false }, but the renderer passes the KeyboardEvent itself (renderer.ts:735). Spreading a DOM event copies only isTrusted, so code is undefined and no Shift-too row ever matches. Cost: on the terminals view Alt+Shift+= does not grow the pane, though terminal-resize is shiftToo for it. Zoom still works because main builds a plain KeyInput. Fix: build the input field by field, as the drawer does in #704, with one shared helper and a test that uses an event-like input. Issue: https://github.com/naeemba/dashboard/issues/709 Review: https://github.com/naeemba/dashboard/pull/704#discussion_r5016953123
