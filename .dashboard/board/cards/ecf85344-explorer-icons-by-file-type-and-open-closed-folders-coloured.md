---
id: ecf85344-078a-458e-a0f5-cb932a3beb67
title: Explorer icons by file type and open/closed folders, coloured
column: Doing
order: 0
priority: medium
parent: null
branch: explorer-icons-by-file-type-and-open-closed
createdAt: 2026-12-20T16:03:17.838Z
updatedAt: 2026-12-20T20:42:18.074Z
---

Today every Explorer row has the same file or folder icon. Want VS Code-like icons:
- folders: closed and open (Lucide Folder / FolderOpen);
- files by type: code, JSON/YAML/config, markdown/text, image, lock, test, shell, etc. Lucide (already the app's icon set, src/renderer/app/icons.ts) has FileCode, FileJson, FileText, FileImage, FileLock, FileTerminal and more, so no new icon package.
- coloured by type through CSS variables in the app's theme (e.g. TS blue, JSON yellow, markdown grey), readable in the app's theme; icons stay currentColor otherwise.
The extension-to-icon/colour table is one data module with a test for its lookup (a name with no extension, a dotfile like .gitignore, Makefile/Dockerfile by name). A doc-only check by hand in the app; screenshots from scripts/performance/screenshot.mjs.
