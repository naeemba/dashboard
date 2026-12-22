---
id: e29ff256-7569-4709-baa8-0f27ce033789
title: The Files view shows a PDF in Chromium's viewer instead of "This file is binary"
column: Done
order: 16.965174129353233
priority: high
parent: null
branch: the-files-view-shows-a-pdf-in-chromium-s-vi
pullRequest: 683
createdAt: 2026-12-21T13:22:16.420Z
updatedAt: 2026-12-21T14:00:19.176Z
finishedAt: 2026-12-21T13:59:46.150Z
---

User, 2026-12-21: "the file viewer was working with pdf files I believe but now it can't". Traced: a PDF opens only from the PDF tile on a Claude screen (chat-view.ts → bridge.readPdf → pdfOverlay in src/renderer/app/overlay.ts, Chromium's own viewer in a frame). The Explorer, Ctrl+P, file links and the Files view go through readForViewer (src/main/drawer/drawer-files.ts), which sees NUL bytes and answers "This file is binary" — before #677 as well as after.

Want:
- readForViewer answers a PDF (by extension, under the viewer's size limit, or the PDF tile's own limit if larger — reuse pdfRefusal in src/shared/chat/chat-pdf.ts rather than a second rule) as a PDF, and the Files view shows it in its tab in Chromium's PDF viewer, the same way pdfOverlay does (blob URL revoked when the tab closes; window-navigation.ts's rules for the frame kept).
- The manager page, which has no Files view, shows it in the existing pdfOverlay.
- Escape and the Files view's tab keys still work when the PDF frame has the keyboard (overlay.ts already hands Escape back from the PDF frame; follow that path).
- The reply shape decision (which files are PDFs, which refusal) in a module with a test (workflow-rule-2); the view checked by hand.

Docs: docs/drawer/README.md (Files view), a line in the chat docs if the tile now shares the path.

<!-- comment 2026-12-21T13:42:41.914Z -->

Pull request #683 opened: Show a PDF in the Files view in Chromium's viewer https://github.com/naeemba/dashboard/pull/683

<!-- comment 2026-12-21T13:43:17.896Z -->

Pull request #683 opened: Show a PDF in the Files view in Chromium's viewer https://github.com/naeemba/dashboard/pull/683

<!-- comment 2026-12-21T13:59:06.932Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed: tab keys now forwarded from the window's own contents too (app-window.ts), the PDF key rule moved into window-navigation.ts with a test, two stale pdfOverlay comments. Round 2 re-review: nothing open. CI passed on the head commit. The PDF view still needs a hand check in the app.

<!-- comment 2026-12-21T13:59:46.088Z -->

Pull request #683 merged: Show a PDF in the Files view in Chromium's viewer https://github.com/naeemba/dashboard/pull/683

<!-- comment 2026-12-21T14:00:19.126Z -->

Pull request #683 merged: Show a PDF in the Files view in Chromium's viewer https://github.com/naeemba/dashboard/pull/683
