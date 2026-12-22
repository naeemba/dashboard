---
id: 3a33c1fb-da53-4dc7-b46a-299bdd94c4cb
title: Stash and restore drafts in the Claude pane's box
column: Done
order: 613
priority: low
parent: null
branch: work-board-card-3a33c1fb-da53-4dc7-b46a-299
pullRequest: 123
updatedAt: 2026-10-31T23:34:31.521Z
finishedAt: 2026-10-31T23:34:31.521Z
---

Claude Code: Ctrl+S stashes a draft; Up brings back a cleared draft (last 10). Pane: Up keeps only the one draft from before the history walk (chat-view.ts:345). Size S.

<!-- comment 2026-10-31T23:34:31.521Z -->

Shipped in #123: Alt+S stashes the box's draft and empties it; Up walks the stash (newest first, last 10 kept) before the prompts sent. Released as 2.27.0. Needs app rebuild and a hand check.
