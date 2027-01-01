---
id: b8a62e67-5155-4033-b887-1a5e58660eb5
title: "[Bug] Closing an image opened by a click in the chat leaves the keyboard nowhere"
column: Done
order: 874
priority: high
parent: null
branch: bug-closing-an-image-opened-by-a-click-in-t
pullRequest: 895
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2027-01-01T13:51:18.055Z
updatedAt: 2027-01-01T14:52:39.571Z
finishedAt: 2027-01-01T14:52:10.642Z
---

- **What happens:** you click an image in the chat while the keyboard is in the Claude prompt, then press Escape. The image closes, but the keyboard is not back in the prompt, and what you type next is lost. It should be back in the prompt.
- **How to see it:** put the keyboard in the Claude prompt, click an image in the chat, press Escape, type.
- **Cause:** the mouse press takes the keyboard off the prompt before the click opens the image, so closing gives it back to nothing.
- **Where:** src/renderer/chat/chat-screen-links.ts (the mousedown listener); the image opens in src/renderer/chat/chat-screen-click.ts.
- **Watch out:** card b05eaff1 fixes this for diagrams by preventing the mousedown default. Doing the same for images would stop them being dragged out of the chat.
- **Found in:** the demo app, while building card b05eaff1-75e7-4a7c-af0f-e17db03f6188.

<!-- comment 2027-01-01T14:22:50.662Z -->

Spec check: nothing here needs an answer from the person, and no requirements conflict. No files changed. Checked by reading the code; I did not run the app.

The cause is as the card says: viewerOverlay (src/renderer/app/overlay.ts) remembers document.activeElement when it opens and gives the keyboard back to that. After a press on an image that is the page's body.

For the builder:

1. "Back in the prompt" means back to what had the keyboard at the press. That is what diagrams do (docs/chat/diagrams-spec.md, requirement 10). Always focusing main's prompt would pull you out of a worker or the notes if you were typing there when you clicked an image in main.
2. Without stopping drags: on mousedown, remember document.activeElement and do not prevent the default. On click, if the keyboard is on the body, focus the remembered element before screenClick opens the image. The remembered element may be gone by then (isConnected).
3. followLinks (src/renderer/chat/chat-screen-links.ts) serves main's chat and the agent screen, so a fix there covers both. An agent's conversation sheet calls screenClick itself (chat-agents-view.ts); its dialog should hold the keyboard already, so only check it by hand.
4. The card names only images, but a PDF tile is a plain div and opens through the same viewerOverlay, so from the code it loses the keyboard the same way. The fix in point 2 covers it if it runs before every screenClick. A job's log link is different: it is a real link and takes the keyboard itself, so point 2 does not change it. Leave it out of this card.
5. An image attached above the prompt is meant to keep the keyboard on its thumbnail after a click (chat-attachments.ts). Do not move that to the prompt: the arrows and the remove key work from there.

Tests: there is no DOM in the tests. By hand: close by Escape, Enter and click; drag an image out of the chat; click with the keyboard in a worker; click an attached thumbnail; open a PDF tile.

<!-- comment 2027-01-01T14:22:54.342Z -->

Ship passed: The card can be built as written: its cause matches the code and nothing needs an answer from the person. The comment says how to keep dragging working, that PDF tiles look to have the same bug, and that attached thumbnails must keep the keyboard.

<!-- comment 2027-01-01T14:32:07.690Z -->

Fixed in 62eaeb3de, pull request #895 (https://github.com/naeemba/dashboard/pull/895).

followLinks (src/renderer/chat/chat-screen-links.ts) remembers what had the keyboard at the press. If the press left it on the body, a click on an image, diagram or PDF tile gives it back before the viewer opens. This replaces the diagram-only preventDefault, so images still drag. docs/chat/README.md is updated.

Seen: pnpm check passes (9659 tests). The new image and PDF tests in chat-screen-links.test.ts failed before the fix. In the demo app, with real mouse events on an image placed in the chat log, typing lands in the prompt after closing by Escape, Enter and click, and a drag still starts.

Not tried in the app: a PDF tile, a diagram, the keyboard in a worker, an attached thumbnail, an agent's conversation sheet. Of these, the PDF tile and the thumbnail have unit tests.

Left out, as the spec check said: closing a job's log gives the keyboard back to its link.

<!-- comment 2027-01-01T14:32:11.954Z -->

Doing passed: Closing an image, diagram or PDF opened by a click in the chat gives the keyboard back to what had it at the press, and images still drag. Pull request #895 is open; pnpm check passes and the image case was tried in the demo app, while PDF tiles, diagrams and workers were not.

<!-- comment 2027-01-01T14:32:20.632Z -->

Pull request #895 opened: [Fix] Give the keyboard back after closing a clicked image or PDF https://github.com/naeemba/dashboard/pull/895

<!-- comment 2027-01-01T14:51:38.792Z -->

Review loop on #895: ready to merge at 9e27a67c7. All CI checks pass, pnpm check passes (9661 tests), no conflicts with main.

Fixed:
- Must fix (8e3793586): with the first fix, clicking a diagram in a plan waiting for approval and pressing Escape left the keyboard on the plan's box, so a reason being typed there was lost. Now every clicked image, diagram or PDF tile gives the keyboard back to what had it at the press, except an attached thumbnail, which keeps it.
- Suggestion (e0094410e): a test that a click on plain text leaves the prompt alone.
- Suggestion (9e27a67c7): docs/chat/README.md no longer says images and PDFs open the same way as a diagram.

Turned down: none of the posted comments. Cards made: none.

Not tried in the app: a diagram in a waiting plan (stand-in tests only), closing a PDF, the keyboard in a worker, an attached thumbnail. To check the plan case: type in 'No, keep planning', click a diagram in the plan, press Escape, keep typing. The installed app needs a rebuild and restart first.

<!-- comment 2027-01-01T14:51:43.770Z -->

Review passed: Pull request #895 is ready to merge: the review's one must-fix (a diagram clicked in a waiting plan lost the keyboard) and two suggestions are fixed, and all checks pass. The plan case is covered by tests but was not tried in the app.

<!-- comment 2027-01-01T14:52:39.571Z -->

Pull request #895 merged: [Fix] Give the keyboard back after closing a clicked image or PDF https://github.com/naeemba/dashboard/pull/895
