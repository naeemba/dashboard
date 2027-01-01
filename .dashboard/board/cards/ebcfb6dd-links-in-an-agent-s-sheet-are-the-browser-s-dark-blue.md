---
id: ebcfb6dd-bf04-4a88-8757-88f164f40e28
title: Links in an agent's sheet are the browser's dark blue
column: Doing
order: 3
priority: medium
parent: null
branch: links-in-an-agent-s-sheet-are-the-browser-s
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-26T23:41:22.802Z
updatedAt: 2027-01-01T14:49:31.655Z
---

Open an agent from the task strip on the Claude screen: a file or pane link in the prompt it was given, in a tool's output or in a notice is rgb(0, 0, 238), close to unreadable on a dark page, in both looks. The link colour in src/renderer/chat/chat.css names .chat a, .chat-btw-answer a and .chat-text a, and the sheet hangs off the body, outside .chat. Name .chat-agent-dialog a there and in the hover rule.

Issue: https://github.com/naeemba/dashboard/issues/822
Review: https://github.com/naeemba/dashboard/pull/820#discussion_r5063495413

<!-- comment 2027-01-01T14:48:24.539Z -->

Checked in the code on 2027-01-01: still there in the new look. chat.css gives the link colour to .chat a, .chat-btw-answer a and .chat-text a, not to .chat-agent-dialog a, and chat-v3.css takes the underline off links in that sheet too, so they are harder still to spot. There is one look now: 'in both looks' on the card no longer holds.

<!-- comment 2027-01-01T14:49:23.062Z -->

Spec checked against the code on this branch (read only, the app was not run, nothing changed). No problems that block building.
- Confirmed: src/renderer/chat/chat.css:255-265 colours .chat a, .chat-btw-answer a and .chat-text a only, and openOverlay appends the sheet to document.body, so links there outside .chat-text get no colour. chat-v3.css:177 already names .chat-agent-dialog and takes their underline off.
- The fix as written is enough: add .chat-agent-dialog a to the colour rule and .chat-agent-dialog a:hover to the hover rule. It does not override chat-v3.css:181, which is more specific and keeps a link in a tool call's line the line's own colour.
- The workflow and task output sheets use the same class (viewerOverlay('chat-agent', ...)), so they get the colour too.
- 'In both looks' no longer holds: there is one look, so one check.
- The comment above the rule (chat.css:248-254) says only /btw's sheet is named on its own; it has to name the agent's sheet too.
- No DOM tests here, so a test cannot prove the colour: check by hand or with scripts/performance/screenshot.mjs.

<!-- comment 2027-01-01T14:49:31.547Z -->

Ship passed: The spec matches the code and can be built as written: add .chat-agent-dialog a to the link colour and hover rules in chat.css, and update the comment above them. Nothing needs an answer from the person; 'in both looks' is out of date, there is one look.
