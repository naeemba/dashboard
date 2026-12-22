---
id: 1b60136b-82c0-4350-9e04-3f2b43aaaf94
title: Ask a side question in the Claude pane without adding it to history (/btw)
column: Done
order: 611
priority: low
parent: null
branch: work-board-card-1b60136b-82c0-4350-9e04-3f2
pullRequest: 118
updatedAt: 2026-10-31T23:20:37.665Z
finishedAt: 2026-10-31T23:20:37.665Z
---

Claude Code: /btw gives one tool-less answer kept out of history, works mid-turn. SDK: no direct API; a separate query with forkSession and no tools would do it, unverified. If not feasible, comment on the card and stop without a PR. Size M.

<!-- comment 2026-10-31T22:50:51.462Z -->

Built in #118: /btw calls the session's askSideQuestion (in the pinned SDK, undeclared in its types). Checked: answered mid-turn in under a second, nothing in the transcript.

<!-- comment 2026-10-31T23:20:37.665Z -->

Shipped in PR #118: /btw asks a side question beside the running turn, answered from the conversation so far without tools and kept out of it. Version 2.24.0.
