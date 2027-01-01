---
id: a83778c9-8f88-4843-918d-107fbc5f43f0
title: "[Bug] A web page's square bottom corners stick out over the browser panel's rounded corners"
column: Ship
order: 1
priority: low
milestone: v3
parent: null
branch: bug-a-web-page-s-square-bottom-corners-stic
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-31T15:28:53.983Z
updatedAt: 2027-01-01T16:42:55.147Z
---

- What happens: with a web page open in the browser view, the page's square bottom corners stick out over the rounded corners of the panel round it, and leave a gap in its border. It shows most with a light page on the dark theme. The page should stay inside the panel's border.
- How to see it: v3 look on, dark theme, open any light page in the browser view, and look at the panel's two bottom corners. The old look has it too, with a radius of 8px; in the v3 look of #886 the radius is 12px, so the gap is a little longer.
- Cause: the page is a native view, which CSS cannot clip.
- Simplest fix: square bottom corners on the browser view's panel only.
- Where: `.sides > .view:not(.view-terminals)` in `src/renderer/app/index.css`, and `--frame-radius` in `src/renderer/app/frame-v3.css` (from #886).
- Fits beside card f45ec24a, which draws the browser view's frame in the v3 look but does not name this.
- Found in: the review of https://github.com/naeemba/dashboard/pull/886

<!-- comment 2027-01-01T16:42:24.317Z -->

Pull request #902 (card f45ec24a) restyles the browser's address bar and tabs and is in review while this is built. Read its diff first and keep this change to the page's corners, so whichever lands second has little to merge.
