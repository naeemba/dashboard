---
id: 20eb9edc-321f-445a-9f0e-017ec55689bc
title: Redesign the settings screen
column: Done
order: 754
priority: medium
parent: null
branch: redesign-the-settings-screen
pullRequest: 748
assignee: benyamin chehrazi
agent: terminal 2
createdAt: 2026-12-21T11:41:41.791Z
updatedAt: 2026-12-25T09:17:15.412Z
finishedAt: 2026-12-24T19:44:45.625Z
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

<!-- comment 2026-12-24T13:31:03.882Z -->

Benyamin's specifics (2026-12-24): the screen is not searchable and has no dividers. Wanted: (1) a search/filter box that narrows every row as you type (by name, description and setting key); (2) clear sections, separated like other settings apps (he points at T3 Code's settings as the model): a side list of sections (Appearance with Theme first, Keys, Terminals and shell, Workers and jobs, Review, Explorer, Budget, Updates, Advanced) the arrows walk, each section with its own heading and visual dividers between groups. Keep keyboard first and the arm-then-press key rows. Coordinate with 60fa101d (v3 look, behind appearance.v3): this card is the structure (sections, search, dividers); use the v3 base parts/tokens from #744 where they exist rather than inventing new styles, and don't fork the v3 card's work.

<!-- comment 2026-12-24T13:58:53.700Z -->

Pull request #748 opened: Settings: sections, a search over every row, and resets https://github.com/naeemba/dashboard/pull/748

<!-- comment 2026-12-24T19:44:45.479Z -->

Pull request #748 merged: Settings: sections, a search over every row, and resets https://github.com/naeemba/dashboard/pull/748

<!-- comment 2026-12-24T21:34:55.753Z -->

Pull request #748 merged: Settings: sections, a search over every row, and resets https://github.com/naeemba/dashboard/pull/748

<!-- comment 2026-12-25T09:17:15.411Z -->

Follow-up to #748 after the test build: PR #769 adds Save (Enter) and Cancel (Escape) on typed rows, a list of installed monospace fonts with live preview, a list for the budget limit, and a gear at the foot of the drawer's rail. One code review run, both findings fixed.
