---
id: 20eb9edc-321f-445a-9f0e-017ec55689bc
title: Redesign the settings screen
column: Todo
order: 1
priority: medium
parent: null
createdAt: 2026-12-21T11:41:41.791Z
updatedAt: 2026-12-21T11:41:41.791Z
---

The settings screen (src/renderer/settings/settings-view.ts, settings-rows.ts; docs/settings/README.md) is one long table: keys, font, shell, colours, weather place, jobs, workers, Explorer show/hide and more in one list.

Asked for by the user 2026-12-21; the specifics of what bothers them are NOT written yet: get them from the user before shipping and add them here.

Starting points:
- Sections (Appearance, Keys, Terminals and shell, Workers and jobs, Explorer, Budget, Advanced) with a side list the arrows walk, and a filter that searches every row.
- Each row shows its value, its default, and whether it is changed; a reset per row and per section.
- Key rows keep the arm-then-press flow and say when a key clashes.
- Room for the theme picker (its own card) under Appearance.
- Keyboard first (conventions-rule-1); help blurb updated (keys-rule-2); row rules in modules with tests (workflow-rule-2); screenshots via scripts/performance/screenshot.mjs.

Docs: docs/settings/README.md.
