---
id: 113a0fe1-6e26-4613-9f07-634bab417e24
title: One configFolder for settings.json and the packaged .env
column: Done
order: 676
priority: low
parent: null
branch: one-configfolder-for-settings-json-and-the
pullRequest: 483
createdAt: 2026-11-28T21:37:17.139Z
updatedAt: 2026-11-29T04:15:36.077Z
finishedAt: 2026-11-29T04:15:36.077Z
---

Whole-app review 2026-11-29.
Problem: settingsFilePath (settings-store.ts:14-17) builds `(xdgConfigHome || home/.config)/dashboard/settings.json`, with a comment that it lives 'Beside the .env file main already reads'. main.ts:93-95 builds the packaged .env path with its own `process.env.XDG_CONFIG_HOME || path.join(app.getPath('home'), '.config')`, then 'dashboard', '.env'. The coupling is only in a comment.
What happens: move settings.json (say to ~/Library/Application Support on macOS, or rename the folder) and the .env stays behind; someone who keeps both in one dotfiles folder finds their API keys silently no longer read.
Root fix: export `configFolder(home, xdgConfigHome)` from settings-store.ts, use it in settingsFilePath and in main.ts: `path.join(configFolder(app.getPath('home'), process.env.XDG_CONFIG_HOME), '.env')`. settingsFile is computed later (main.ts:145), so call the helper rather than reorder.
Deleted: main.ts's own folder expression.
Guard: a settings-store test for configFolder with and without XDG_CONFIG_HOME.
Files: src/main/settings/settings-store.ts, src/main/main.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T03:56:46.418Z -->

Overlap check: PR #464 (New-conversation key reuses refusedWhileWorking) also touches src/main/main.ts, one hunk at line ~501 (registerDrawer). This card changes main.ts:93-95 (environmentFile) and settings-store.ts. No shared lines; a merge should resolve on its own.

<!-- comment 2026-11-29T04:00:33.052Z -->

Pull request #483 opened: One configFolder for settings.json and the packaged .env https://github.com/naeemba/dashboard/pull/483

<!-- comment 2026-11-29T04:14:31.379Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed at low. Two doc findings fixed (ae545eb8, 5e57180e): config-home.ts moved from the settings Files list to docs/app/README.md plus a docs/app/history.md line; settings README now gives the full path $XDG_CONFIG_HOME/dashboard/settings.json and no source names. 0 rejected, nothing open, no conflicts with main. CI green on the head commit. Code and design unchanged from what the card asked for.

<!-- comment 2026-11-29T04:15:36.016Z -->

Pull request #483 merged: One configFolder for settings.json and the packaged .env https://github.com/naeemba/dashboard/pull/483
