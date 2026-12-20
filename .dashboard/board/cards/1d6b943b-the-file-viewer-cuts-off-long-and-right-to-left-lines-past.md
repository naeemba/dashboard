---
id: 1d6b943b-95d5-4edb-b21a-9665f1c16557
title: The file viewer cuts off long and right-to-left lines past its edge
column: Doing
order: 0
priority: high
parent: null
branch: the-file-viewer-cuts-off-long-and-right-to
createdAt: 2026-12-20T16:07:25.684Z
updatedAt: 2026-12-20T18:41:01.086Z
---

Opening a Persian text file in the file viewer (screenshot 2026-12-20): long lines run past the viewer's right edge and cannot be reached. There is no horizontal scroll, and each RTL line starts off-screen to the right, so its beginning is the part cut off. Short lines sit at the left after the line numbers, LTR-aligned, though the text is RTL.

Want:
- Long lines wrap inside the viewer (soft wrap, the line number stays on the first visual line), so nothing is out of the box; if a no-wrap view is kept, it scrolls horizontally and the scroll is reachable by keyboard.
- Each line takes its direction from its own text (dir="auto" or the same first-strong rule the chat's RTL blocks use), so a Persian line is right-aligned and reads from its start, and an English line stays left-aligned.
- Line numbers stay on the left for every line.
Covers the data viewer (any text file) and the Markdown doc view if it has the same overflow. A decision module with a test for any direction rule; the view itself checked by hand.
