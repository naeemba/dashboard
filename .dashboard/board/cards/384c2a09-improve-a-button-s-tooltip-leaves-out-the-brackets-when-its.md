---
id: 384c2a09-f1be-498c-93ef-34ac8f5bab44
title: "[Improve] A button's tooltip leaves out the brackets when its key is unbound"
column: Backlog
order: 114
priority: low
parent: null
createdAt: 2026-12-28T23:42:11.453Z
updatedAt: 2026-12-28T23:42:11.454Z
---

- Now: the browser's back, forward and reload buttons and the board toolbar's `withKey` build `text (key)` by hand from a binding port fed by `bindingName` (`src/shared/settings/settings.ts:480`), which answers 'Nothing' for an unbound key. With the browser's back key unbound, its tooltip ends in "(Nothing)".
- Better: use `titleWithKey(text, key)` from `src/renderer/app/icons.ts`, with a binding that can be null, as the view icons do in `src/renderer/app/chrome-bars.ts`. The tooltip is then only the words.
- If we leave it: a person who unbinds one of these keys reads "(Nothing)" in the tooltip, and the same rule is written three times.
- Where: `src/renderer/browser/browser-view.ts:79`, `src/renderer/board/board-toolbar.ts:58`
- Found in: https://github.com/naeemba/dashboard/pull/834 (`titleWithKey` arrives with that pull request, so start after it merges)
