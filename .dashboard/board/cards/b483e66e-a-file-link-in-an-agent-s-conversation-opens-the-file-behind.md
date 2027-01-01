---
id: b483e66e-5808-4b0d-8d3f-c24d3c72ff99
title: A file link in an agent's conversation opens the file behind the sheet
column: Doing
order: 2
priority: medium
parent: null
branch: a-file-link-in-an-agent-s-conversation-open
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-30T14:44:09.759Z
updatedAt: 2027-01-01T15:43:23.878Z
---

A plain click on a file link in an agent's conversation switches the page to its Files view under the sheet, so nothing seems to happen until the sheet is closed. In src/renderer/chat/chat-agents-view.ts, openFile does not close the sheet first, as a pane link in the same handler does. It was like this before #860.

Issue: https://github.com/naeemba/dashboard/issues/863
Review: https://github.com/naeemba/dashboard/pull/860#discussion_r5099314219

<!-- comment 2027-01-01T15:43:19.844Z -->

Spec check, by reading the code only; nothing was run or changed. No question for the person.
- The claim holds: src/renderer/chat/chat-agents-view.ts line 120 passes say.openFile straight through. viewFile (src/renderer/drawer/file-doors.ts) then switches to the Files view under the sheet.
- Reuse leave() in the same click handler, before say.openFile(file, line), as goToPane, editFile and openInBrowser do. Keep the line, or main.ts:42 stops opening at 42. leave() first, so the box does not take the keyboard back from the opened file.
- The card does not say what happens when the file goes to VS Code; the review says the sheet 'could stay'. Settled by what is there: always leave, as the link menu's editor choice does, VS Code included. If the sheet stayed and VS Code failed to open, viewFile would fall back to the Files view behind it, the same bug.
- With Files turned off, or on the manager's page, the file opens in a viewer over the page. Leaving there too means Escape from that viewer lands on the chat box, not the agent's conversation.
- This is the only sheet to fix: the main log is the only other user of watchFileLinks, and it has no sheet.
- Update the comment above leave() in that file, which names only the pane link and the menu's choices.
- No DOM tests here, so check by hand: open an agent's conversation, click a path with a line; the sheet goes, the file shows at that line, the keyboard is in it. Repeat with VS Code chosen and with Files off.

<!-- comment 2027-01-01T15:43:23.840Z -->

Ship passed: The spec is right about the code and ready to build: call the existing leave() before say.openFile(file, line) in chat-agents-view.ts, in every case, VS Code and Files-off included. Details and the hand check are in the comment.
