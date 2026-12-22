---
id: 1d6b943b-95d5-4edb-b21a-9665f1c16557
title: The file viewer cuts off long and right-to-left lines past its edge
column: Done
order: 16.950248756218905
priority: high
parent: null
branch: the-file-viewer-cuts-off-long-and-right-to
pullRequest: 672
createdAt: 2026-12-20T16:07:25.684Z
updatedAt: 2026-12-20T18:54:44.130Z
finishedAt: 2026-12-20T18:54:44.130Z
---

Opening a Persian text file in the file viewer (screenshot 2026-12-20): long lines run past the viewer's right edge and cannot be reached. There is no horizontal scroll, and each RTL line starts off-screen to the right, so its beginning is the part cut off. Short lines sit at the left after the line numbers, LTR-aligned, though the text is RTL.

Want:
- Long lines wrap inside the viewer (soft wrap, the line number stays on the first visual line), so nothing is out of the box; if a no-wrap view is kept, it scrolls horizontally and the scroll is reachable by keyboard.
- Each line takes its direction from its own text (dir="auto" or the same first-strong rule the chat's RTL blocks use), so a Persian line is right-aligned and reads from its start, and an English line stays left-aligned.
- Line numbers stay on the left for every line.
Covers the data viewer (any text file) and the Markdown doc view if it has the same overflow. A decision module with a test for any direction rule; the view itself checked by hand.

<!-- comment 2026-12-20T18:44:43.140Z -->

Pull request #672 opened: Wrap long lines in the file viewer and lay each out by its own direction https://github.com/naeemba/dashboard/pull/672

<!-- comment 2026-12-20T18:54:07.380Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed the Markdown doc view's wrap (overflow-wrap break-word instead of anywhere) and a comment's tense, in 5e8cbc8c6; nothing rejected, nothing open. CI passed on the head commit.

<!-- comment 2026-12-20T18:54:44.071Z -->

Pull request #672 merged: Wrap long lines in the file viewer and lay each out by its own direction https://github.com/naeemba/dashboard/pull/672
