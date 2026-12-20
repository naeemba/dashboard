---
id: edc75263-e663-4b58-9026-17318b438d83
title: "The drawer becomes an activity bar: Sessions and an Explorer of every project file, any file opening in the viewer"
column: Done
order: 558.5
priority: medium
parent: null
branch: the-drawer-becomes-an-activity-bar-sessions
pullRequest: 653
createdAt: 2026-12-19T16:10:58.232Z
updatedAt: 2026-12-19T20:29:27.247Z
finishedAt: 2026-12-19T20:29:27.247Z
---

The user wants the left drawer to work like VS Code's side bar: a narrow nav strip at the far left with one item per tool, and the panel beside it showing the chosen tool. For now it has two tools, and more will be added later, so a tool is one row in a list, not hard-coded.

1. **Sessions:** the Claude conversations the drawer lists today, behaving as now (resume, F2 rename, Load more).
2. **Explorer:** every file of the project as a tree, not only docs/ markdown, YAML and JSON. It lists what git sees (tracked plus untracked files that are not ignored), so node_modules and build output stay out. A file with a leading dot that holds secrets (`.env*`, `.credentials.json`) is still never listed or read; keep the existing rule's intent. The filter, folder open and close, and the arrow keys behave as the docs tree's do today.

The doc viewer opens any text file: markdown rendered and YAML or JSON folded as today, and any other text file shown highlighted by its language with line numbers. An image is shown as an image. A binary or oversized file gets a line saying it can't be shown. The Edit row still opens it in nvim.

The manager page keeps its `.dashboard` and `.claude` roots in Explorer.

Keyboard first (conventions-rule-1): every tool in the strip is reachable by key, Ctrl+Shift+D still opens the drawer, and each tool has its own key (actions.ts rows, help.ts and the blurbs updated, keys-rule-2).

Done when: both tools work by keyboard and mouse, the tool list is data, and the docs/drawer README, its scenarios and a decision record the new shape. Check by hand in the app at a narrow and a wide window. Screenshots in the PR via scripts/performance/screenshot.mjs.

<!-- comment 2026-12-19T18:31:17.784Z -->

Pull request #653 opened: The drawer becomes a strip of tools: Sessions, and an Explorer of every project file https://github.com/naeemba/dashboard/pull/653

<!-- comment 2026-12-19T18:53:29.958Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 7 (submodule folders listed as files, silent tool switch on a hidden drawer, .envrc missed by the secrets rule, superseded decisions marked, 3 nits); round 2 fixed 2 (folder-symlink message wording, unexported DrawerKeyFlags). Nothing open, no conflicts, CI green on the head commit. Still owed by hand: the narrow/wide window check in the app.

<!-- comment 2026-12-19T20:29:27.218Z -->

Pull request #653 merged: The drawer becomes a strip of tools: Sessions, and an Explorer of every project file https://github.com/naeemba/dashboard/pull/653
