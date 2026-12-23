---
id: 7d721038-fefc-4176-81ee-8c0061ec4b2c
title: Pick a theme from a list on the settings screen, applied live
column: Done
order: 744
priority: medium
parent: null
branch: pick-a-theme-from-a-list-on-the-settings-sc
pullRequest: 739
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-21T11:41:32.831Z
updatedAt: 2026-12-23T15:42:13.892Z
finishedAt: 2026-12-23T15:41:45.957Z
---

Today a theme is a raw colour map in settings.json (`theme`, src/shared/settings/settings.ts); changing it means pasting hex colours by hand. `"theme": "dark"` is already recognised as someone reaching for a feature that does not exist (settings.ts:453).

Want:
- Named built-in themes: the shipped default, Catppuccin Mocha and Latte, GitHub dark and light, Solarized dark, and the others theme-tokens.test.ts already holds to contrast (docs/settings/README.md: theme-tokens).
- A Theme row on the settings screen opening a list the arrows walk; moving the highlight previews the theme on the whole app at once, Enter keeps it, Escape puts back the one before (keyboard first, conventions-rule-1).
- settings.json keeps the theme's name; a hand-edited colour map still works and shows as "Custom".
- Terminals, the Claude screen, the board, notes, the browser chrome and the Files view all follow the change without a restart.
- Optional, if small: follow the system's light/dark setting.
- The theme table is a data module; the name → colours rule and the Custom fallback in a module with a test (workflow-rule-2). Every shipped theme passes theme-tokens.test.ts.
- Help blurb for the settings screen updated (keys-rule-2). Screenshots via scripts/performance/screenshot.mjs.

Docs: docs/settings/README.md.

<!-- comment 2026-12-23T11:48:12.505Z -->

Pull request #739 opened: Pick a theme from a list on the settings screen, applied live https://github.com/naeemba/dashboard/pull/739

<!-- comment 2026-12-23T15:41:45.738Z -->

Pull request #739 merged: Pick a theme from a list on the settings screen, applied live https://github.com/naeemba/dashboard/pull/739

<!-- comment 2026-12-23T15:42:13.808Z -->

Pull request #739 merged: Pick a theme from a list on the settings screen, applied live https://github.com/naeemba/dashboard/pull/739
