---
id: 302ca9cd-b842-4d41-a5ee-79c765e780da
title: "Explorer: gitignored and dot files look different, with settings to show or hide each"
column: Done
order: 580
priority: medium
parent: null
branch: explorer-gitignored-and-dot-files-look-diff
pullRequest: 680
createdAt: 2026-12-20T16:03:25.937Z
updatedAt: 2026-12-20T21:25:45.435Z
finishedAt: 2026-12-20T21:25:45.435Z
---

Since #670 the Explorer lists every file and dims what git ignores. Want:
- gitignored entries and dot files (name starting with .) each look distinct from ordinary rows and from each other (e.g. ignored dimmed, dotfiles italic or a muted colour), the way VS Code greys ignored files;
- two settings, explorer.showIgnored and explorer.showHidden (names to fit the settings file's scheme), both on by default so nothing disappears unexpectedly; each reachable without the mouse: a row in the settings window and an Explorer key that toggles it (a row in src/shared/keys/actions.ts and the help dialog, keys-rule-2).
- When ignored files are hidden, a folder that is entirely ignored (node_modules, dist) disappears too; .git stays out of the tree as now.
- The Explorer's whole-project filter (separate card) follows the same two settings.
Docs: drawer README and a drawer decision for the defaults.

<!-- comment 2026-12-20T18:46:43.883Z -->

From 91993697 (Explorer filter searches the whole project): the filter now lists every file git sees plus git's ignored list (`projectEntries(path, true)` in src/main/drawer/drawer-files.ts, ignored entries carry `ignored: true`, an ignored folder as one `folder: true` row). When this card adds the show/hide settings, the filter has to follow them too: drop `ignored` entries and dot-named ones from `whole` in drawerRows (src/renderer/drawer/drawer-rows.ts), or skip the ignored list in the `files:project` call from drawer-view.ts's search(). drawer-decision-9 says so.

<!-- comment 2026-12-20T21:11:48.930Z -->

Pull request #680 opened: Explorer slants dot files and hides ignored or dot files by setting or key https://github.com/naeemba/dashboard/pull/680

<!-- comment 2026-12-20T21:24:53.452Z -->

Review loop converged, ready to merge: 1 round, 5 low/nit threads fixed (show-key notice, FileEntry doc, drawerKey comment wrap, isShow required, own test for show keys), none rejected or open. CI passed on the head commit.

<!-- comment 2026-12-20T21:25:45.340Z -->

Pull request #680 merged: Explorer slants dot files and hides ignored or dot files by setting or key https://github.com/naeemba/dashboard/pull/680
