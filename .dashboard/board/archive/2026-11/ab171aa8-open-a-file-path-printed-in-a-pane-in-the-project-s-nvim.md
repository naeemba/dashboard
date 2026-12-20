---
id: ab171aa8-c950-4458-9f27-b4608534e01d
title: Open a file path printed in a pane in the project's nvim
column: Done
order: 177
priority: medium
parent: null
branch: pane-file-links
pullRequest: 75
updatedAt: 2026-11-06T14:39:23.573Z
finishedAt: 2026-11-06T14:39:23.573Z
---

Click a path, or press Alt+O for hint mode (letter labels over every path on screen). Resolve against the pane's live cwd, falling back to the project root. Only existing regular files open. Open with nvim --remote +line in the current window, then switch to nvim mode.

<!-- comment 2026-10-22T09:11:24.511Z -->

Pull request #75: click a path or press Alt+O to open it in the project's nvim at its line. Resolved from the pane's live folder, then its start folder, then the project.
