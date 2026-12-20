---
id: 91993697-7732-4c32-a1b6-7d72621ff403
title: The Explorer's filter searches the whole project, not only the folders already open
column: Done
order: 577
priority: medium
parent: null
branch: the-explorer-s-filter-searches-the-whole-pr
pullRequest: 675
createdAt: 2026-12-20T16:03:01.463Z
updatedAt: 2026-12-20T20:27:43.842Z
finishedAt: 2026-12-20T20:27:43.842Z
---

Since #670 the Explorer reads a folder at a time, so its filter only finds files in folders the person has opened: a file in a closed folder never shows up.

Want: typing in the Explorer's filter searches every file in the project and shows each match with its folder path (VS Code's explorer filter / quick open style), ranked the way quick open ranks.

How, without fzf or ripgrep: the app already has both halves. projectFiles (src/main/app/git.ts) lists every file git sees, and rankFiles is quick open's fuzzy ranking; quick open has its own files:project channel since #670. Reuse those rather than adding a binary (rg is not on every machine, and fzf would be a second ranking that disagrees with quick open's).
- Ignored and dot files: the filter follows the Explorer's show settings (card: ignored and dot files look different and have show/hide settings). When ignored files are shown, add git's ignored list (ls-files --others --ignored --exclude-standard --directory, so node_modules is one row, not 100k) rather than walking it.
- Selecting a match reveals it in the tree: its folders open and the row is selected, so Enter opens it like any row.
- Keyboard first: arrow keys walk the matches, Enter opens, Escape clears the filter and returns to the tree where it was.

<!-- comment 2026-12-20T18:51:43.128Z -->

Pull request #675 opened: The Explorer's filter searches the whole project, not only the folders already open https://github.com/naeemba/dashboard/pull/675

<!-- comment 2026-12-20T19:06:58.734Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 6 findings: the filter found nothing in a folder that is not a git repository (cb149099e); the highlight jumped to another file when the whole-project list arrived (cd53c47cf); the restore and reveal highlight branches now have tests, and the ignored class is set once (cd53c47cf); CSS reuses search-detail (4e37868f9); comments rewrapped (0e2b37eed). Round 2 re-review left nothing open. CI is green on the head commit.

<!-- comment 2026-12-20T20:26:16.562Z -->

Per the user's decision, the filter now searches quick open's list (projectFiles): node_modules/, out/ and other ignored paths never match. The non-git-folder fallback stays and leaves ignored files out too. drawer-decision-9, the drawer README, history and the root README say so. Merged main (#677 Files view) by hand: a revealed match opens in the Files view. pnpm check passed. Second review loop: 1 round, 3 low/nit findings, all fixed (a pending reveal no longer steals the highlight 215ea381d; dead folder icon dropped df34facba; PR description rewritten). CI is green on df34facba. Ready to merge.

<!-- comment 2026-12-20T20:27:43.763Z -->

Pull request #675 merged: The Explorer's filter searches the whole project, not only the folders already open https://github.com/naeemba/dashboard/pull/675
