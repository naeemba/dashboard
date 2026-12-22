---
id: 2d93c165-66ee-4fba-8828-147e8a7972d0
title: Every screen and popup reads well under a user theme such as Catppuccin Mocha
column: Done
order: 16.761194029850746
priority: high
parent: null
branch: every-screen-and-popup-reads-well-under-a-u
pullRequest: 523
createdAt: 2026-12-03T11:23:47.292Z
updatedAt: 2026-12-03T12:00:36.532Z
finishedAt: 2026-12-03T12:00:36.532Z
---

User ask 2026-12-03: with settings.json theme set to Catppuccin Mocha (background #1e1e2e, foreground #cdd6f4, palette from ~/.config/alacritty/alacritty.toml), opacity 0.9, many screens have poor contrast between text and its background. Review every screen and layer: each project view (Claude screen, terminals, nvim, board, notes, browser, markets), the manager and its tabs (Queues included), the title and status bars, the drawer, the help dialog, which-key strip, every dialog and popup, menus, the job cards, chat thinking/tool rows. Take a screenshot of each under Mocha and under the shipped default theme, before and after. Fix at the root: the CSS colours are derived from the theme's named colours (85 var(--background/foreground/black/white/brightBlack/brightWhite) uses and 19 hard-coded hex/rgba in src/renderer/**/*.css); the derived surfaces, muted text and borders assume the shipped Ghostty palette, where black (#1d1f21) is darker than background, and Catppuccin's black (#45475a) is lighter. Derive surfaces and muted text from background/foreground (color-mix) so any theme keeps contrast, with a contrast check in a decision module and test (WCAG 4.5:1 for body text, 3:1 for muted/large) over the shipped theme and Catppuccin Mocha. Do not quit or restart the running Dashboard app; to see screens, run a separate dev instance from the worktree. Put the before/after screenshots in the PR.

<!-- comment 2026-12-03T11:43:29.812Z -->

Pull request #523 opened: Every screen reads well under a user theme such as Catppuccin Mocha https://github.com/naeemba/dashboard/pull/523

<!-- comment 2026-12-03T11:59:34.964Z -->

Review loop converged, ready to merge. 2 rounds (floor-addressed): round 1 fixed 4 review threads (807e474c), round 2 fixed the last low thread, surface-raised equalling background under Solarized Light, with a test (00e57744); final check accepted it. No conflicts, nothing waiting on a person, CI green on the head commit.

<!-- comment 2026-12-03T12:00:36.475Z -->

Pull request #523 merged: Every screen reads well under a user theme such as Catppuccin Mocha https://github.com/naeemba/dashboard/pull/523
