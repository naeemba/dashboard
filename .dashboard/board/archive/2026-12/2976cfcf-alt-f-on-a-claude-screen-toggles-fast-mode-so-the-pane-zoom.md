---
id: 2976cfcf-fa1e-4f51-b12d-2d947df9c696
title: Alt+F on a Claude screen toggles fast mode, so the pane zoom key never reaches main or a worker
column: Cancelled
order: 44
priority: low
parent: null
createdAt: 2026-12-21T14:15:36.840Z
updatedAt: 2026-12-22T12:31:49.931Z
finishedAt: 2026-12-22T12:31:49.931Z
---

Found in #687's review (2026-12-21), rejected there as out of scope: terminal-zoom ships on Alt+F (src/shared/keys/pane-layout-actions.ts) and the Claude screen's fast-mode key also takes Alt+F, which wins while a Claude screen has the keyboard (chatShadow, src/shared/keys/lookup.ts). Main and every worker are Claude screens, so Alt+F never zooms a pane from them: you press Alt+F to fill the page with a worker and fast mode toggles instead.

Want: one of the two moves to a free key so zoom works from every pane; the user's own rebinding kept; help, which-key and docs/keys follow (keys-rule-2).

<!-- comment 2026-12-22T12:31:42.287Z -->

Duplicate of 72d85859 (both #688).
