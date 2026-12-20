---
id: 2a7184b1-5400-42ce-9a48-8e7850f1e467
title: Remove a project from the open projects
column: Done
order: 33
priority: medium
parent: null
branch: remove-a-project
pullRequest: 32
finishedAt: 2026-12-20T12:55:19.979Z
---

Shipped in PR #32. Cmd+W on the manager's list, Ctrl+W elsewhere, closes the project the highlight is on — from a pane row too, since those panes are that project's. The page leaves the tab strip, the five shells and the editor are killed, and the session file is written without it.

It refuses while a pane has an agent working or a question waiting, and names the panes in the way. close-project.ts decides that and words it, and asks paneIsFree — the same predicate the command screen picks a pane by, so a pane that screen will not type into is one this will not kill without asking. What it cannot see is a dev server, a tail or vim, which read as idle here exactly as they do on the command screen; the help blurb says so rather than letting the key promise more.

A closed slot is emptied rather than spliced out and is never given to another project: every pane is named by its slot. The worktree records naming a pane in it give that pane up, the way the launch clears every pane on read, or the card stays in flight with nothing running to finish it. A ship whose git half is still going when the project closes refuses rather than starting an agent in a pane no page has.

renderer.ts was at 597 code lines against the 600 ceiling, so this split first along the seam that file had named: src/page.ts holds the Page type, pane and page building, the map of panes by terminal id and the restyle. renderer.ts is 480 code lines, page.ts is 178.

Not done, deliberately: main cannot refuse the close while a card's ship is mid-git — it is a send with no answer — so that case comes back as a message afterwards instead.

https://github.com/naeemba/dashboard/pull/32
