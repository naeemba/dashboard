---
id: b19b13d1-7bff-47f6-96bc-13fd391a1207
title: "Chat: the image and copy keys work in a subagent's sheet"
column: Done
order: 880
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-the-image-and-copy-keys-work-in-a-suba
pullRequest: 901
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T12:24:55.358Z
updatedAt: 2027-01-01T16:36:36.383Z
finishedAt: 2027-01-01T16:36:23.773Z
---

**What:** The sheet that shows a subagent's own conversation draws diagrams, images and code blocks, but hears only the arrows, Enter and Escape. The image key and the copy key work there too, so nothing in it needs the mouse.

**Done when:**
13. In the sheet that shows a subagent's own conversation, with no message selected, the image key and the copy key step through everything the sheet shows, from the top. With a message selected, they step through only that message's pictures or code blocks, as in the main chat. (Decided by the person, 2027-01-01.)
20 (its part). The help dialog and docs/chat describe what this task adds, and requirement 13 in docs/chat/diagrams-spec.md is reworded to say the above.

**Not included:** any new way of selecting a message in the sheet (Up, Down and a click already do); any other key of the chat.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** f49cbcb2-a87d-4bcd-a728-18a3d32f794b and b05eaff1-75e7-4a7c-af0f-e17db03f6188

<!-- comment 2027-01-01T15:27:55.671Z -->

Spec check, read against the code at 751f27d91. Nothing changed, nothing run in the app.

For the person:
1. Requirement 13 says no message is selected in a subagent's sheet. That is not so: since 267492e77 (the agents key) Up and Down walk its messages, a click selects one, and Enter unfolds the selected one (chat-agents-view.ts, `selected`; docs/chat/README.md, "Up and Down walk its entries"). The spec does not say what the two keys do once one is selected. Built as "always everything", you walk to message 20, press Alt+I and get the picture of message 1. Built as the main chat does it, you get message 20's.

For the builder, whatever the answer:
2. Each press works by a click (pressNext), and the sheet's click listener selects the message clicked in. So the first press from "nothing selected" selects a message. If the key then reads that selection, the second press stays inside that message and never reaches the rest. A press by key must not count as selecting.
3. The copy key walks the whole sheet, so its next block can be off screen: the tick then shows where nobody sees it. Bring the block into view.
4. The app's key lookup skips any key pressed in a dialog (renderer.ts, the OVERLAY_SELECTOR check), and the sheet's own handler drops keys with a modifier. So the sheet has to match claude-image and claude-copy itself, from the settings: a fixed Alt+I breaks for whoever rebound it. ChatViewOptions has `binding(name)`; matchesBinding is in shared/keys/binding.ts.
5. Reuse TARGETS and pressNext. "Everything the sheet shows" means visible targets only: what is in a folded tool call is skipped, as in the main chat. Order as requirement 11: diagrams and images, then PDFs.
6. With nothing to press, say so. The texts in NONE speak of "this entry", which is wrong for a whole sheet, and onNotice writes to the status line, which lies blurred under the sheet, so check it can be read.

<!-- comment 2027-01-01T15:43:55.193Z -->

Spec check finished. No file changed, nothing run in the app.

The person's answer to point 1 of comment #1: (a). With a message selected, the image and copy keys step through only that message's pictures or code blocks, as in the main chat; with none selected, they step through the whole sheet from the top. The card's text now says so. The spec file still has the old wording of requirement 13: reword it in this task's pull request.

For the builder, on top of points 2 to 6 of comment #1:
- Point 2 matters more with this answer. A press by key must leave the selection as it was; a real mouse click still selects.
- ChatSelection.press cannot be reused as it is: with nothing selected it returns without doing anything, and its walk is remembered by message number. The whole sheet needs its own walk, which starts from the top again when the selection changes.
- PDFs over the whole sheet: suggested order is all diagrams and images first, then all PDFs, which is what the TARGETS selectors give when run over the whole sheet.
- The sheet redraws while the subagent runs, and diagrams appear late. A walk remembered as a position then repeats or skips a target; remember the last target itself.
- claude-image and claude-copy in src/shared/keys/actions.ts say "the selected entry's next…", and the help dialog shows that. Update both.

<!-- comment 2027-01-01T15:44:04.985Z -->

Ship passed: The spec is ready to build: the person chose that with a message selected the image and copy keys step through only that message, and with none selected through the whole sheet from the top. The card's text says so, and comments #1 and #2 hold the points for the builder, including rewording requirement 13 in the spec file.

<!-- comment 2027-01-01T16:07:44.586Z -->

Built and opened as pull request #901 (commit 395039f7c, pushed). pnpm check passes.
What it does: in a subagent's sheet, Alt+I and Alt+C step through the whole sheet from the top with nothing selected, and through only the selected message otherwise. A key press never selects; the walk remembers the last target itself and restarts when the selection moves. Keys are read from the settings. With nothing to press, a note shows under the sheet's title. Code: createSheetWalk in chat-selection.ts, key handling in chat-agents-view.ts. Help rows, docs/chat and requirement 13 updated.
Also changes the main chat: the tick after copying by key now shows without the pointer over the block.
Seen in the demo app: copying, opening a diagram, nothing to copy, a selected message. Not tried in the app: PDFs, real mouse clicks, rebound keys, scrolling to an off-screen block, a sheet still growing. The sheet's key handling has no automated test (no DOM environment); the walk has six cases for each key.
Left out, no card: other messages from inside the sheet (Copied ... from a link's menu) still go to the blurred status line.

<!-- comment 2027-01-01T16:07:48.462Z -->

Doing passed: The image and copy keys step through a subagent's sheet, whole or only the selected message, in pull request #901 with pnpm check passing. PDFs, mouse clicks, rebound keys, off-screen scrolling and a growing sheet were not tried in the app.

<!-- comment 2027-01-01T16:07:55.700Z -->

Pull request #901 opened: [Feat] Step the image and copy keys through a subagent's sheet https://github.com/naeemba/dashboard/pull/901

<!-- comment 2027-01-01T16:35:45.198Z -->

Review loop on #901 finished: ready to merge, all CI checks pass on d054c7990 (Linux and Windows), no conflicts.
Merged main in first: GitHub showed a conflict, only in docs/chat/history.md, which git's union merge settles by itself.
Fixed: (1) must fix: chat-agents-view.test.ts, which came in with main, failed because its stand-in elements lacked two methods the sheet now calls (417ec2760); (2) the 'no block to copy' note stayed up after Enter unfolded the block (d2e15e6c7); (3) the sheet's keys had no tests, three added (d054c7990).
Turned down: no posted comment. Dropped before posting: a rewrite of the nextInEntry call in createSheetWalk, taste only. Left alone: the note stays up if the agent writes a block later; the copy key still copies it.
Card made: 8ed1a3ce-b95a-4eff-ad97-20fa7a1a715d, messages from inside the sheet land on the blurred status line.
Tried by a reviewer with the real sheet code in headless Chrome, not the Electron app, before the fixes: walking and wrapping, mouse clicks, rebound keys, off-screen blocks, a growing sheet. All worked. Nobody tried: a PDF that really opens from the sheet, the note in the app's own themes, the Enter fix in the app.
Local pnpm check had one timeout, letter-keys.test.ts, under heavy load; it passes alone and in CI.
For the person: the description says a human review is needed, for the walk and selection logic.

<!-- comment 2027-01-01T16:35:49.996Z -->

Review passed: #901 is ready to merge once the person has read it: 3 review comments fixed, none turned down, all CI checks pass on d054c7990. Nobody tried a PDF that really opens from the sheet, or the note in the app's own themes.

<!-- comment 2027-01-01T16:36:36.383Z -->

Pull request #901 merged: [Feat] Step the image and copy keys through a subagent's sheet https://github.com/naeemba/dashboard/pull/901
