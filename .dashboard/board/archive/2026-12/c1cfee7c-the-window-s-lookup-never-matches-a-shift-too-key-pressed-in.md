---
id: c1cfee7c-6445-414f-ad39-c29b019511b9
title: The window's lookup never matches a Shift-too key pressed in the renderer
column: Done
order: 717
priority: medium
parent: null
branch: the-window-s-lookup-never-matches-a-shift-t
pullRequest: 711
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-22T12:18:06.729Z
updatedAt: 2026-12-22T12:48:29.361Z
finishedAt: 2026-12-22T12:47:59.930Z
---

mapShortcut (src/shared/keys/lookup.ts:78) builds the Shift-less input as { ...input, shiftKey: false }, but the renderer passes the KeyboardEvent itself (renderer.ts:735). Spreading a DOM event copies only isTrusted, so code is undefined and no Shift-too row ever matches. Cost: on the terminals view Alt+Shift+= does not grow the pane, though terminal-resize is shiftToo for it. Zoom still works because main builds a plain KeyInput. Fix: build the input field by field, as the drawer does in #704, with one shared helper and a test that uses an event-like input. Issue: https://github.com/naeemba/dashboard/issues/709 Review: https://github.com/naeemba/dashboard/pull/704#discussion_r5016953123

<!-- comment 2026-12-22T12:37:10.692Z -->

Stopped at the gate, no PR. Bug confirmed: in vitest, mapShortcut(Object.create(key({code:'Equal',altKey,shiftKey})), defaultSettings(false).keys) returns null, while the same keystroke as a plain object gives terminal-resize +1. The spread came in with c7e1a8349 ("Answer the review of the window zoom keys"). Overlap: open #704 adds the shared helper matchesShiftToo(entry, input, binding) to src/shared/keys/lookup.ts, just above mapShortcut. It already builds the input field by field and is tested with an Object.create input. Any fix here either adds a second helper beside it or conflicts with it. Recommended: once #704 merges, change line 78 to ACTIONS.find((each) => heard-scope && matchesShiftToo(each, input, keys[each.name])) and add a mapShortcut test that uses an Object.create input. That is about 3 lines.

<!-- comment 2026-12-22T12:39:49.290Z -->

Pull request #711 opened: Match Shift-too keys pressed in the window https://github.com/naeemba/dashboard/pull/711

<!-- comment 2026-12-22T12:40:26.251Z -->

Pull request #711 opened: Match Shift-too keys pressed in the window https://github.com/naeemba/dashboard/pull/711

<!-- comment 2026-12-22T12:47:11.131Z -->

Review loop converged in 1 round with no findings and no commits. CI passed on head c5ea1784c. Ready to merge.

<!-- comment 2026-12-22T12:47:59.532Z -->

Pull request #711 merged: Match Shift-too keys pressed in the window https://github.com/naeemba/dashboard/pull/711

<!-- comment 2026-12-22T12:48:29.297Z -->

Pull request #711 merged: Match Shift-too keys pressed in the window https://github.com/naeemba/dashboard/pull/711
