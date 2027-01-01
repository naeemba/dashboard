---
id: aa0bd762-bcde-4bec-896e-ad7a28fe99f2
title: Tooltips on the browser and board buttons read (Nothing) when their key is unbound
column: Cancelled
order: 63
priority: low
parent: null
createdAt: 2026-12-28T23:56:50.383Z
updatedAt: 2027-01-01T17:06:56.481Z
finishedAt: 2027-01-01T17:06:56.481Z
---

**[low]** [out-of-scope] `titleWithKey` leaves the key out of a tooltip when the action has none, but the tooltips written before it still print the key by hand from `bindingName`, which answers `Nothing` for an unbound action (`src/shared/settings/settings.ts:481`).

Example: unbind the browser's back key in the settings, then hover the back button. It reads `<description> (Nothing)`, where the Notes icon here with no key reads just `Notes`.

Places, all unchanged by this PR:

- `src/renderer/browser/browser-view.ts:79` (back, forward, reload)
- `src/renderer/board/board-toolbar.ts:58` (`withKey`, the board's buttons)
- `src/renderer/board/board-toolbar.ts:140` (the filter button: `Nothing changes, Nothing resets`)

The first two can call `titleWithKey` once their `binding` port answers `null` for an unbound key; the third needs its own wording. Not for this PR.

Issue: https://github.com/naeemba/dashboard/issues/835
Review: https://github.com/naeemba/dashboard/pull/834#discussion_r5080183564

<!-- comment 2027-01-01T17:06:49.457Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. True, but only seen after unbinding a key, and harmless.
