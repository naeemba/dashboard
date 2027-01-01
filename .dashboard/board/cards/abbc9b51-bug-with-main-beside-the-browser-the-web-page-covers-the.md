---
id: abbc9b51-bece-44e1-ba20-957c63f5350d
title: "[Bug] With main beside the browser, the web page covers the panel's right border"
column: Backlog
order: 162
priority: low
parent: null
createdAt: 2027-01-01T16:51:23.872Z
updatedAt: 2027-01-01T16:51:23.873Z
---

- What happens: with main beside the browser, the web page covers the panel's 1px right border along its whole height. The page should stop at the border and leave it visible.
- How to see it: put main beside the browser with a web page open, at a window width where the panel starts on a half pixel, and look at the panel's right edge. In a demo instance the page's box ran from x=725.5 to 1391, and the native view was drawn to 1392.
- Cause: `zoomedBounds` rounds the position and the width separately, so both round up when the panel starts on a half pixel: 725.5 becomes 726, 665.5 becomes 666, and 726 + 666 = 1392. The top and height are rounded the same way.
- Likely fix: round the two edges instead, and take the width as the difference between them.
- Where: `zoomedBounds` in `src/main/browser/browser-tabs.ts`, with its tests in `src/main/browser/browser-tabs.test.ts`
- Found in: the work on card a83778c9
