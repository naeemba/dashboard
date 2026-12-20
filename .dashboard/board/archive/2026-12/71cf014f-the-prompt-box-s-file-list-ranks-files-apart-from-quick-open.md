---
id: 71cf014f-7fb4-4760-9b4d-c53f7bf721e6
title: The prompt box's @ file list ranks files apart from quick open's rankFiles
column: Done
order: 571
priority: low
parent: null
branch: the-prompt-box-s-file-list-ranks-files-apar
pullRequest: 669
createdAt: 2026-12-19T18:43:28.294Z
updatedAt: 2026-12-19T21:08:18.549Z
finishedAt: 2026-12-19T21:08:18.549Z
---

chat-mentions.ts:19 ranks git's file list with ranked plus a shorter-path tie-break, while quick open ranks the same kind of list through rankFiles (name before folder). @page and Ctrl+P page can put different files first, and the next ranking change lands in one and misses the other. Issue: https://github.com/naeemba/dashboard/issues/656 Review: https://github.com/naeemba/dashboard/pull/654#discussion_r4989396062

<!-- comment 2026-12-19T20:27:09.754Z -->

Stopped before building: rankFiles (src/renderer/app/file-match.ts) exists only on PR #654's branch, not on origin/main, so chat-mentions.ts cannot route through it until #654 merges. #654 also rewrites src/shared/app/fuzzy.ts, which fileRows' ranked comes from. Fix once #654 is in: fileRows(files, query) = rankFiles(files, (file) => file, query, SHOWN).map((match) => match.item), keeping the chatview test in chat-mentions.test.ts and adding one where a name match beats a shorter folder match. Alternative: fold it into #654 itself.

<!-- comment 2026-12-19T20:55:18.852Z -->

Pull request #669 opened: Rank the @ file list through quick open's rankFiles https://github.com/naeemba/dashboard/pull/669

<!-- comment 2026-12-19T21:08:13.273Z -->

Converged, ready to merge. Review loop: 1 round, 2 nits fixed (0f23f5226: comment and chat-decision-4 point at rankFiles; 7a3fe43c6: test title matches its assertions), none rejected or open. Merged main in (9a719ae60, clean) after GitHub reported a conflict; CI green on the head.

<!-- comment 2026-12-19T21:08:18.498Z -->

Pull request #669 merged: Rank the @ file list through quick open's rankFiles https://github.com/naeemba/dashboard/pull/669
