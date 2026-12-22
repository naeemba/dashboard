---
id: 5d9d52de-67be-4948-a765-3bf76ccf93e7
title: "Keys: a Shift-too key pressed in the window never matches (Alt+Shift+= doesn't grow a pane)"
column: Cancelled
order: 43
priority: medium
parent: null
createdAt: 2026-12-22T12:28:03.350Z
updatedAt: 2026-12-22T12:31:27.130Z
finishedAt: 2026-12-22T12:31:27.130Z
---

Issue #709, found in #704's review. mapShortcut in src/shared/keys/lookup.ts:78 spreads a DOM KeyboardEvent ({ ...input, shiftKey: false }); its key/code/modifiers are prototype getters, so the copy has code undefined and never matches. Build the Shift-less input field by field in one helper shared with drawer-view.ts (#704), with a test passing an input whose fields are prototype getters. Closes #709.

<!-- comment 2026-12-22T12:31:19.466Z -->

Duplicate of c1cfee7c (both #709).
