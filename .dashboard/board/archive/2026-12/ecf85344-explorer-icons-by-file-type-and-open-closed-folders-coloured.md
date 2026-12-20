---
id: ecf85344-078a-458e-a0f5-cb932a3beb67
title: Explorer icons by file type and open/closed folders, coloured
column: Done
order: 579
priority: medium
parent: null
branch: explorer-icons-by-file-type-and-open-closed
pullRequest: 679
createdAt: 2026-12-20T16:03:17.838Z
updatedAt: 2026-12-20T20:59:45.303Z
finishedAt: 2026-12-20T20:59:45.303Z
---

Today every Explorer row has the same file or folder icon. Want VS Code-like icons:
- folders: closed and open (Lucide Folder / FolderOpen);
- files by type: code, JSON/YAML/config, markdown/text, image, lock, test, shell, etc. Lucide (already the app's icon set, src/renderer/app/icons.ts) has FileCode, FileJson, FileText, FileImage, FileLock, FileTerminal and more, so no new icon package.
- coloured by type through CSS variables in the app's theme (e.g. TS blue, JSON yellow, markdown grey), readable in the app's theme; icons stay currentColor otherwise.
The extension-to-icon/colour table is one data module with a test for its lookup (a name with no extension, a dotfile like .gitignore, Makefile/Dockerfile by name). A doc-only check by hand in the app; screenshots from scripts/performance/screenshot.mjs.

<!-- comment 2026-12-20T20:48:44.775Z -->

Pull request #679 opened: Explorer icons show a file's type in its theme colour and a folder open or closed https://github.com/naeemba/dashboard/pull/679

<!-- comment 2026-12-20T20:58:42.335Z -->

Review loop converged, ready to merge. 1 round: lookup tables became Maps so names like constructor/__proto__ fall back to the plain file icon, with a test (7a6a4c23a); fileIcon helper moved below drawer-view.ts's header comment (3a6992557). Nothing rejected or open. CI passed on the head commit.

<!-- comment 2026-12-20T20:59:45.188Z -->

Pull request #679 merged: Explorer icons show a file's type in its theme colour and a folder open or closed https://github.com/naeemba/dashboard/pull/679
