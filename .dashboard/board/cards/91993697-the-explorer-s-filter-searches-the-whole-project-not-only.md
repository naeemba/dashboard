---
id: 91993697-7732-4c32-a1b6-7d72621ff403
title: The Explorer's filter searches the whole project, not only the folders already open
column: Review
order: 2
priority: medium
parent: null
branch: the-explorer-s-filter-searches-the-whole-pr
pullRequest: 675
createdAt: 2026-12-20T16:03:01.463Z
updatedAt: 2026-12-20T19:06:58.734Z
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
