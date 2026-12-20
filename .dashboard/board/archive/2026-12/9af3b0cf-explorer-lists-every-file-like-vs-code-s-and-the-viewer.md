---
id: 9af3b0cf-2f5e-4a4c-9b72-2ef8c7b4ea41
title: Explorer lists every file like VS Code's, and the viewer opens any file, secrets included
column: Done
order: 572
priority: medium
parent: null
branch: explorer-lists-every-file-like-vs-code-s-an
pullRequest: 670
createdAt: 2026-12-20T13:04:08.540Z
updatedAt: 2026-12-20T14:49:47.609Z
finishedAt: 2026-12-20T14:49:47.609Z
---

What the person asked for (2026-12-20):

1. The viewer opens any file the person clicks or links to, read-only: inside the project, in another project, or anywhere on disk. Today `readScope` (src/main/drawer/drawer-files.ts:96) refuses a path outside the page's folders with "Only a file under ~/... that holds no secrets ... opens here".
2. The secrets rule goes: `.env`, `.npmrc`, `.netrc`, credentials files and the rest list and open like any other file. The person's reasoning: they are the person's own files, agents read them anyway, and nvim on the same page already opens them, so the rule protects nothing. `holdsSecrets` also filters `chat-file-find.ts`; drop it there as well. `.git/` stays hidden in the Explorer tree as VS Code does, but opens if linked.
3. The project Explorer reads a folder at a time like the manager page's (`managerFolder`) and VS Code's: every file and folder, hidden ones included, a folder read only when opened (so node_modules costs nothing until expanded), gitignored entries shown dimmed (one `git check-ignore --stdin` per opened folder), not hidden.
4. Ctrl+P and the Claude screen's @ list keep `projectFiles` (git's list), so node_modules never floods them.

Docs: docs/drawer/decisions.md has the decisions this reverses ("Explorer lists what git sees", "The secrets rule narrows…"): write new decisions superseding them, with the reason above, and update the drawer README and help blurbs if the Explorer's description changes.

<!-- comment 2026-12-20T13:43:47.484Z -->

Pull request #670 opened: Explorer lists every file a folder at a time; the viewer opens any file https://github.com/naeemba/dashboard/pull/670

<!-- comment 2026-12-20T14:28:59.017Z -->

Converged, ready to merge. Review loop: 4 rounds, 8 threads addressed, 0 rejected. All were pipe/FIFO handling, an EPIPE on stdin and docs; the card's asks are unchanged. After the loop: (1) security fix e0b550d3f: Explorer check-ignore now runs from the project folder, and every app git call passes safe.bareRepository=explicit and core.fsmonitor=false, so a shipped bare-repo-shaped folder can't run an fsmonitor command; (2) 96f92f78e: Windows drive-path images in docs; (3) bc4fda785: board cards checked out LF (this windows CI failure also hits main). CI green on bc4fda785.

<!-- comment 2026-12-20T14:36:26.259Z -->

Dropped the Explorer fsmonitor test, which passed without the fix (2745d479a); the git.test.ts test that fails without it stays. CI green on 2745d479a. Ready to merge.

<!-- comment 2026-12-20T14:49:47.543Z -->

Pull request #670 merged: Explorer lists every file a folder at a time; the viewer opens any file https://github.com/naeemba/dashboard/pull/670
