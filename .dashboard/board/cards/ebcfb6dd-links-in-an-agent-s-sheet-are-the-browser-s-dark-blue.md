---
id: ebcfb6dd-bf04-4a88-8757-88f164f40e28
title: Links in an agent's sheet are the browser's dark blue
column: Ship
order: 0
priority: medium
parent: null
branch: links-in-an-agent-s-sheet-are-the-browser-s
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-26T23:41:22.802Z
updatedAt: 2027-01-01T14:48:49.870Z
---

Open an agent from the task strip on the Claude screen: a file or pane link in the prompt it was given, in a tool's output or in a notice is rgb(0, 0, 238), close to unreadable on a dark page, in both looks. The link colour in src/renderer/chat/chat.css names .chat a, .chat-btw-answer a and .chat-text a, and the sheet hangs off the body, outside .chat. Name .chat-agent-dialog a there and in the hover rule.

Issue: https://github.com/naeemba/dashboard/issues/822
Review: https://github.com/naeemba/dashboard/pull/820#discussion_r5063495413

<!-- comment 2027-01-01T14:48:24.539Z -->

Checked in the code on 2027-01-01: still there in the new look. chat.css gives the link colour to .chat a, .chat-btw-answer a and .chat-text a, not to .chat-agent-dialog a, and chat-v3.css takes the underline off links in that sheet too, so they are harder still to spot. There is one look now: 'in both looks' on the card no longer holds.
