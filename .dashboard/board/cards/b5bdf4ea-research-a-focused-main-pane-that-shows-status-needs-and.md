---
id: b5bdf4ea-288c-4add-91d3-79047294c469
title: "Research: a focused main pane that shows status, needs and outcomes instead of the full transcript"
column: Backlog
order: 24
priority: medium
parent: null
createdAt: 2026-12-22T11:01:40.854Z
updatedAt: 2026-12-22T11:01:40.855Z
---

The user mostly uses the main pane to see status: what came out, what needs them, what to check. The detail (messages in and out, commands run, tool output) should stay reachable but not be what they read. Research what the main pane (the Claude screen, src/renderer/chat; docs/chat/README.md) could become: e.g. a summary/digest view over the transcript, collapsing tool runs and worker notices, pinned 'needs you' and 'to check' items, a timeline of outcomes, a toggle between digest and full transcript. Look at how other tools handle this: agent/IDE UIs (Cursor, Windsurf, Zed agent panel, GitHub Copilot agent, Devin, OpenHands, Claude Code's own verbose/compact modes, Claude.ai/ChatGPT tool-call collapsing), CI dashboards, chat-ops tools, and any open-source orchestration UI with a supervisor view. Give 2-3 concepts with an ASCII mockup each, what they need from data the app already has (notices, reports, pane queue, board, needs-you list), keyboard-first (conventions-rule-1), and a recommended first slice as card-sized steps. Cite sources. Result as a comment on this card, then move the card to Done.
