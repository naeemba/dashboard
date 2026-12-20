---
id: 0f879bd4-ecec-4b31-9531-f6e60b975f06
title: Ctrl+P opens a quick-open box that finds a project file by name and opens it in the viewer
column: Done
order: 566
priority: medium
parent: null
branch: ctrl-p-opens-a-quick-open-box-that-finds-a
pullRequest: 654
createdAt: 2026-12-19T16:11:06.116Z
updatedAt: 2026-12-19T20:50:30.753Z
finishedAt: 2026-12-19T20:50:30.753Z
---

Like VS Code's Ctrl+P. It is the first step of a palette the user will grow later, so build it as a box that can take more sources.

On any project page, Ctrl+P opens a box over the page. Typing fuzzy-matches the project's files: the same list the drawer's Explorer shows, meaning what git sees, never secret dotfiles. The best matches come first, with the matched letters marked and the folder shown dim. Arrows walk the rows, Enter opens the file in the doc viewer (with its Edit row to nvim), and Escape closes the box and gives the keyboard back to where it was.

Ctrl+P is the key the user asked for. It is an action row in src/shared/keys/actions.ts, so it can be rebound in settings, and help.ts lists it. Note: Ctrl+P is also a terminal's previous-command key and nvim's. Decide in the PR whether Ctrl+P inside a focused terminal pane or nvim goes to the box or to the pane (keys-rule-1, mode keys pass through), and record the choice as a decision.

Depends on the Explorer card (the file list and the viewer that opens any file). Done when: it works by keyboard, the matching is a module beside a test, and docs are updated.

<!-- comment 2026-12-19T18:10:44.875Z -->

Stopped before building: the dependency is not in yet. The Explorer card (edc75263, Doing, no commits off origin/main) owns the three things this box opens onto: (1) the Explorer file list with its secret-dotfile filter (today only projectFiles in src/main/app/git.ts, with no .env filter); (2) a read of any project file (today docs:read / readDoc in src/main/drawer/docs-list.ts refuses anything outside docs/, e.g. src/main.ts); (3) the viewer for any text file (doc-viewer.ts only renders markdown, data-viewer.ts only YAML/JSON). Built now, Enter on src/main.ts would be refused with nothing shown, or I would write a second reader and viewer in drawer-view.ts/doc-viewer.ts/docs-list.ts that the Explorer branch is about to rewrite. Start this card once the Explorer PR merges; the matcher module and the Ctrl+P action row can then reuse its list IPC and its open-file call.

<!-- comment 2026-12-19T18:36:18.153Z -->

Pull request #654 opened: Ctrl+P opens a quick-open box that finds a project file by name https://github.com/naeemba/dashboard/pull/654

<!-- comment 2026-12-19T19:08:34.466Z -->

Review loop converged in 2 rounds: 12 findings addressed, 0 rejected (tightest fuzzy match, box opens before the file list answers, Explorer ranks through rankFiles, tests and dedups). Base #653 with its fixes merged in cleanly (875c0447). CI: readme and windows pass; the checks job stops at the stacked-PR board-files bug (card 9452d092) before its other steps run, so I ran pnpm check locally: test, typecheck, lint and readme all pass. Ready to merge once #653 lands.

<!-- comment 2026-12-19T20:50:30.689Z -->

Pull request #654 merged: Ctrl+P opens a quick-open box that finds a project file by name https://github.com/naeemba/dashboard/pull/654
