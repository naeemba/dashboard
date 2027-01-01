---
id: 2947f448-3858-4771-9e5f-faa88e4b3d54
title: "[Bug] A PDF has a bright white scrollbar in a dark theme"
column: Done
order: 887
priority: low
milestone: v3
parent: null
branch: bug-a-pdf-has-a-bright-white-scrollbar-in-a
pullRequest: 908
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2027-01-01T17:24:46.405Z
updatedAt: 2027-01-01T22:09:36.073Z
finishedAt: 2027-01-01T22:09:22.285Z
---

- What happens: in a dark theme, a PDF is shown with a bright white scrollbar. It should be dark, to fit the theme.
- How to see it: pick a dark theme and open a PDF longer than its panel.
- Where to start: the app shows a PDF in Chromium's own viewer, in a frame made by `pdfOverlay` in `src/renderer/app/overlay.ts`, used by the PDF dialog and the Files view. The app's scrollbar rules in `src/renderer/app/app.css` do not reach inside that frame.
- Not confirmed: the cause. Nothing in `src/` sets a `color-scheme` or `nativeTheme.themeSource`, so the viewer may not be told that the theme is dark. Check that first, and check whether a PDF opened in a browser tab has the same scrollbar.

<!-- comment 2027-01-01T17:29:51.434Z -->

Spec check. I ran the repository's Electron 45.5.0 on its own, on a headless compositor (not the app), with a 9-page PDF in a blob iframe as pdfOverlay makes it, and as a page of its own as a browser tab has it. No project files changed.

1. The suspected cause is wrong. nativeTheme.themeSource = dark, color-scheme: dark on the iframe, and color-scheme: dark on the page all leave the track at 252,252,252. This desktop already reports dark and the viewer's prefers-color-scheme: dark already matches. Do not set themeSource: it changes nothing here, and would make every web page in the project's browser follow the app's theme.
2. Where the scrollbar is: the viewer is a chrome-extension://.../index.html frame with a further frame inside it, whose own document scrolls. That inner frame's url reads as the blob (or the file, in a tab), not chrome-extension. Setting color-scheme: dark on that inner document's root, through Electron's WebFrameMain.executeJavaScript from main, turned the track to 44,44,44. So the fix starts in main (every contents already passes web-contents-created in src/main/electron/app-window.ts), not in overlay.ts or app.css.
3. There is a second white scrollbar the card does not name: the page thumbnails' one on the left. It needs color-scheme: dark on the root of the chrome-extension frame as well. Each frame's setting fixes only its own bar, so fix both or one stays white.
4. A PDF as a page of its own (a browser tab) has the same white scrollbar. The card says to check this, not whether to fix it. Suggested: fix it too if the same code reaches it, touching only the PDF viewer's frames, never a web page.
5. Not said, safe for the builder to decide: dark comes from the app's theme, not the desktop's (isDark in src/renderer/app/theme-tokens.ts is private to the renderer, so main needs it shared, not copied); a light theme keeps what it has now; a PDF left open while the theme changes should follow it or be right when next opened. The frames appear some time after the iframe gets its address, so the style has to wait for them, and a PDF closed before that must not raise an error.
6. Check by hand: no test environment here can see it. Done means both bars are dark in the PDF dialog and in a Files tab under a dark theme, a light theme is unchanged, and Escape and the tab keys still work in the PDF. Not tested: macOS and Windows, and the app itself.

<!-- comment 2027-01-01T17:30:03.018Z -->

Ship passed: Can be built, with no question for the person. The suspected cause is ruled out: themeSource and color-scheme on the iframe or page do nothing. color-scheme: dark has to be set from main inside the viewer's own two frames (pages and thumbnails); a PDF in a browser tab has the same bar. Details in the comment.

<!-- comment 2027-01-01T17:31:50.290Z -->

Not built yet: no files changed, no commit, no pull request. /fix-bug needs a test that fails before the fix, and none can be made here: the white bars are painted inside Chromium's own PDF viewer, and the tests run without a DOM and with electron stubbed, so a mocked test could pass with the bar still white. I did not reproduce the bug; the cause is taken from comment #1. Plan if the person agrees to go on without a failing test: set color-scheme: dark from main on the root of the viewer's two frames (pages and thumbnails), only under a dark app theme and never on a web page's frames; a unit test, written with the fix, for which frames get it; before and after screenshots of a long PDF in the dialog and a Files tab, in a dark and a light theme.

<!-- comment 2027-01-01T21:58:59.640Z -->

Built, pull request https://github.com/naeemba/dashboard/pull/908, three commits. Main sets color-scheme: dark in the PDF viewer's two frames as each loads, under a dark app theme only (app-window.ts, isPdfViewerFrame in window-navigation.ts); isDark moved to src/shared/app/luminance.ts. Seen in the demo app on Linux, Files tab and PDF dialog: pages' and thumbnails' scrollbars dark under Catppuccin Mocha, unchanged under GitHub Light; Escape and Ctrl+W still work from inside the PDF. Before and after pictures are on the pull request. A PDF as a page of its own gets the setting in both frames (read in a test window, not photographed in the app's browser). pnpm check passes; it first failed two door tests because they matched '-token' in the changed file name theme-tokens.ts, so they now look for the secrets they plant (own commit). Not tested: macOS, Windows. Left out: a PDF open while the theme changes keeps its bars until reopened. The installed app needs a rebuild and restart to show it.

<!-- comment 2027-01-01T21:59:03.768Z -->

Doing passed: Both PDF scrollbars, pages and thumbnails, are dark under a dark theme and unchanged under a light one, seen in the demo app on Linux; https://github.com/naeemba/dashboard/pull/908 has before and after pictures and pnpm check passes. Not tested on macOS or Windows.

<!-- comment 2027-01-01T21:59:11.307Z -->

Pull request #908 opened: [Fix] Darken a PDF's scrollbars under a dark theme https://github.com/naeemba/dashboard/pull/908

<!-- comment 2027-01-01T22:08:35.822Z -->

Review loop on #908 at 903f6c437: ready to merge, no code changed. Four review passes and a judge found nothing worth posting. A copy of the frame handler, run in the repository's Electron on Linux (not the app), set both viewer frames dark in an iframe and as a page of its own, with no error when 30 PDFs were opened and closed quickly. All 7 checks pass, the Windows job included; no conflict with main. Turned down, both in app-window.ts: a comment says 'neither rule' where there are now more than two, and .catch(() => {}) where src/main usually writes .catch(() => undefined); same behaviour, not worth another round. No cards made. Not looked at: the bars on macOS and Windows, and in the app's own browser tab. For the person: the request is marked Human review needed because it edits door-gh.test.ts and door-glab.test.ts; the judge read both edits and they still look for both planted secrets.

<!-- comment 2027-01-01T22:08:39.818Z -->

Review passed: #908 is ready to merge: the review found nothing to fix and all checks pass, Windows included. For the person: a look at the two edited door tests, and the scrollbars were not seen on macOS or Windows.

<!-- comment 2027-01-01T22:09:36.073Z -->

Pull request #908 merged: [Fix] Darken a PDF's scrollbars under a dark theme https://github.com/naeemba/dashboard/pull/908
