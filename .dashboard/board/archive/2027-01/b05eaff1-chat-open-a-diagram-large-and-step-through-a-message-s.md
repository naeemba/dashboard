---
id: b05eaff1-75e7-4a7c-af0f-e17db03f6188
title: "Chat: open a diagram large, and step through a message's pictures with the image key"
column: Done
order: 871
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-open-a-diagram-large-and-step-through
pullRequest: 894
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T12:24:41.523Z
updatedAt: 2027-01-01T14:13:36.363Z
finishedAt: 2027-01-01T14:13:34.257Z
---

**What:** A diagram in the chat opens over the app with the image key or a click. The image key, which today opens only a message's first picture, steps through all of them, images too, so an overview's part diagrams can be reached from the keyboard.

**Done when:**
10. The image key (Alt+I) opens the selected message's diagram over the app at its full size, shrunk only when it is wider than the window. One taller than the window scrolls, with the arrow and page keys too. Escape, Enter or a click closes it, and the keyboard goes back to where it was. A click on a diagram opens it too.
11. Pressing the image key again after closing opens the message's next picture, and starts over after the last. Diagrams and images come in the order they appear, then PDFs. Moving the selection starts from the first again.
20 (its part). The help dialog and docs/chat describe what this task adds: the help dialog says that the image key opens diagrams.

**Not included:** the keys in a subagent's sheet; zooming; saving a diagram as a picture file.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** f49cbcb2-a87d-4bcd-a728-18a3d32f794b

<!-- comment 2027-01-01T13:24:45.582Z -->

Spec check: nothing here needs an answer from the person, and no two requirements conflict. No files changed. #884, which this builds on, is merged and in this branch.

Checked by reading the card, docs/chat/diagrams-spec.md and the chat code. I did not run the app.

For the builder, where the obvious way breaks a requirement:

1. Stepping (11). The walk exists: `pressNext` and `nextInEntry` in shared/chat/chat-commands.ts, held in chat-selection.ts, which starts over when the selection moves. It calls `click()`, and an SVG element has none, so the target is the `.chat-diagram` div. A document-order query also puts PDF tiles first in a message you sent with an @ PDF and images; the spec wants PDFs last, so query them separately.
2. Nothing selected. Today the key then opens the first attached image. `press` returns early when nothing is selected, so adding `image` to the press commands as they are would lose that. The spec does not ask for stepping through attachments: keep what there is.
3. Folded calls. The copy and link keys skip what is not visible. The image key does not today: it can open a picture in a call you unfolded and folded again. Use the same visible filter, or the steps include pictures you cannot see.
4. Large view (10). `viewerOverlay` in app/overlay.ts gives Escape, Enter, focus back and a body that scrolls with the arrow and page keys; `imageOverlay` shows how a click closes. Do not reuse the image's CSS for the diagram: `--shown-height` shrinks a tall one to the window. Pele's SVG already has max-width 100% and height auto. Show a copy, since moving the SVG empties the message. The sheet is a child of the body, so it needs the colours `.chat-diagram` sets, or it is drawn in Pele's own light ones.
5. Click (10). `screenClick` in chat-screen-click.ts serves the main log and the subagent sheet, so one branch there covers both; the card leaves out only the sheet's keys. Its target is a part of the SVG, so use `closest`.
6. Keyboard back after a click (10). `viewerOverlay` gives focus back to what had it when it opened. The press of a click on the log seems to take it off the prompt first, so after closing you would type into nothing. I read this in the code only: try it by hand, for images too.
7. Help (20). The Claude blurb in help.ts is at 60 words, its limit, so saying that the key opens diagrams needs words taken out. The key's own row also needs it: `claude-image` in shared/keys/actions.ts says "image or PDF full size". In docs/chat/README.md, line 129 says "the selected entry's first one".

Tests: there is no DOM in the tests, so the order and the walk can be tested as a small module; the large view, scrolling and focus are checks by hand.

<!-- comment 2027-01-01T13:24:55.151Z -->

Ship passed: The spec can be built as written: nothing needs an answer from the person and no requirements conflict. The card's comment lists seven points for the builder, such as the image view's CSS shrinking a tall diagram and the keyboard possibly being lost after opening by click.

<!-- comment 2027-01-01T13:51:46.129Z -->

Built in commit f7e530d84, pull request #894 (https://github.com/naeemba/dashboard/pull/894), into main.

Requirement 10: the image key or a click opens a diagram over the app (openDiagram in chat-diagram-view.ts, pictureOverlay in overlay.ts). A copy is shown, full size, shrunk only when too wide; a tall one scrolls.
Requirement 11: the image key is now one of the press commands in chat-selection.ts: diagrams and images in page order, then PDFs, then from the start. Folded pictures are skipped. With nothing selected it still opens the first attached image.
Requirement 20 (its part): help.ts, actions.ts, README.md and docs/chat. 'Paste keys copy a paste box' was taken out of the Claude help text for its 60-word limit.

Checked: pnpm check passes (9645 tests, typecheck, lint, readme). chat-selection.test.ts covers the order, starting over and folded pictures. By hand in a demo instance: opening by key and click, scrolling, closing by Escape, Enter and click, stepping, and the keyboard back in the prompt after a click on a diagram.
Not checked: a PDF really opening from the key; the demo's PDF did not exist, so only the step to its tile was seen.

Found, not fixed: clicking an image and closing it leaves the keyboard nowhere. Card b8a62e67-5155-4033-b887-1a5e58660eb5.

<!-- comment 2027-01-01T13:51:51.211Z -->

Doing passed: Chat diagrams open large with the image key or a click, and the key steps through a message's pictures: pull request #894, pnpm check passes. A PDF opening from the key was not tried, and the keyboard being lost after clicking an image is a separate card, b8a62e67.

<!-- comment 2027-01-01T13:51:59.952Z -->

Pull request #894 opened: [Feat] Open chat diagrams large and step through pictures by key https://github.com/naeemba/dashboard/pull/894

<!-- comment 2027-01-01T14:12:54.739Z -->

Review of pull request #894: ready to merge at ed549543c. All its checks pass, windows included, and so does pnpm check on the merged branch (9655 tests).

The review found nothing that had to be fixed, and made two suggestions. Both are fixed:
- Arrow labels in a large diagram sat in darker rectangles in the default theme: 13272b9b3, with a test. Seen fixed in a demo instance.
- The file map in docs/chat/README.md did not name the image key: 08bd41bb7.

main conflicted in docs/chat/README.md, where both sides added a bullet in the same place. Merged in, both kept.
The default-theme screenshot in the pull request is new. The Mocha one is from before the label fix.

Turned down: the pressNext comment in chat-commands.ts names only the copy and link keys (incomplete before this change), and the image key opening an attachment directly when nothing is selected (no visible difference).

Not checked: a PDF really opening from the image key, only read in the code; the large view in a light theme.
Possible, not seen on screen and not carded: in the chat itself, a selected message's tint may show faint rectangles behind a diagram's arrow labels. It would be older than this change.

<!-- comment 2027-01-01T14:13:01.764Z -->

Review passed: Pull request #894 is ready to merge: both review suggestions are fixed, main is merged in and all checks pass. A PDF opening from the image key was only read in the code, never tried.

<!-- comment 2027-01-01T14:13:36.363Z -->

Pull request #894 merged: [Feat] Open chat diagrams large and step through pictures by key https://github.com/naeemba/dashboard/pull/894
