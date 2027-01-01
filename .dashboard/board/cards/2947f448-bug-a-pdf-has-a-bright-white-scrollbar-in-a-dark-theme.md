---
id: 2947f448-3858-4771-9e5f-faa88e4b3d54
title: "[Bug] A PDF has a bright white scrollbar in a dark theme"
column: Ship
order: 2
priority: low
milestone: v3
parent: null
branch: bug-a-pdf-has-a-bright-white-scrollbar-in-a
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2027-01-01T17:24:46.405Z
updatedAt: 2027-01-01T17:25:59.577Z
---

- What happens: in a dark theme, a PDF is shown with a bright white scrollbar. It should be dark, to fit the theme.
- How to see it: pick a dark theme and open a PDF longer than its panel.
- Where to start: the app shows a PDF in Chromium's own viewer, in a frame made by `pdfOverlay` in `src/renderer/app/overlay.ts`, used by the PDF dialog and the Files view. The app's scrollbar rules in `src/renderer/app/app.css` do not reach inside that frame.
- Not confirmed: the cause. Nothing in `src/` sets a `color-scheme` or `nativeTheme.themeSource`, so the viewer may not be told that the theme is dark. Check that first, and check whether a PDF opened in a browser tab has the same scrollbar.
