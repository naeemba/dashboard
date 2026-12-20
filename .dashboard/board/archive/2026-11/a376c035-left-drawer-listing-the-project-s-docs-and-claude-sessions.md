---
id: a376c035-8d4d-4642-9441-44762b0b87a9
title: Left drawer listing the project's docs and Claude sessions
column: Done
order: 127
priority: medium
parent: null
branch: work-board-card-a376c035-8d4d-4642-9441-447
pullRequest: 161
createdAt: 2026-10-29T11:44:11.602Z
updatedAt: 2026-11-01T18:14:10.592Z
finishedAt: 2026-11-01T18:14:10.592Z
---

A drawer on the left of the project page. One key opens it, Esc closes it. It overlays the grid and never resizes it. Two lists, arrow keys walk rows, Enter acts; a filter input with dir = 'auto'.

Docs: the docs/ tree (card 7ade5b82). Enter opens the file in a document pane: the markdown renderer from the SDK pane (card 2b2f2cfe) showing one file instead of a stream, so tables, code and images render. The nvim pane does not render docs; the document pane lands with the SDK pane card, so this card waits on it.

Sessions: the app owns session ids. Every Claude launch gets a uuid the app chose (--session-id on the CLI, the SDK equivalent on the SDK pane) and a row in the app's own index: id, project, cwd or worktree, card, label like dashboard-14, started, last used. The index lives in the app's user data keyed by repo path, never in .dashboard/, since sessions are personal and board.json is tracked. No crawling of ~/.claude/projects/: worktree sessions land in other slugs there and would be missed. Labels can be renamed from the drawer.

Volume: newest 50 rows, then a Load more row at the bottom the arrows reach; Enter loads 50 more.

Resume: Enter on a session spawns a new worker pane (card a639736a) with --resume <id>. Never into a busy pane.

Scope: the drawer is navigation, rows that jump somewhere, never content. Board has cards, Notes has notes.

Usual tax: an ACTIONS row, a help blurb in src/help.ts, [hidden] rule for the drawer class.

<!-- comment 2026-11-01T17:21:53.001Z -->

Shipped in PR #161 (v2.39.0): drawer button at the left of the tabs plus Ctrl+Shift+D; docs/ markdown opens in the project's nvim (no document pane exists yet); sessions from an app-owned index (--session-id on workers and card agents, main recorded from the SDK), F2 rename, Load more by 50, Enter resumes in a new worker pane, refused while running. Not run in the app: needs a rebuild.

<!-- comment 2026-11-01T18:14:10.592Z -->

Shipped in PR #161: left drawer of docs and sessions, toggled from the header button or Ctrl+Shift+D.
