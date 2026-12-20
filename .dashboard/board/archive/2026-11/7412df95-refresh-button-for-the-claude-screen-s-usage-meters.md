---
id: 7412df95-106b-4c8f-8f18-c0ae14144cd4
title: Refresh button for the Claude screen's usage meters
column: Done
order: 168
priority: medium
parent: null
branch: work-board-card-7412df95-106b-4c8f-8f18-c0a
pullRequest: 213
createdAt: 2026-11-05T14:52:35.000Z
updatedAt: 2026-11-05T15:18:43.477Z
finishedAt: 2026-11-05T15:18:43.477Z
---

The Claude screen's status line (context meter, 5h/7d usage, cache warm) is measured after each turn, so it can look stale between turns. Add a small refresh icon beside the usage meters that re-asks for context usage and plan usage now (the same calls measureOf uses), spinning while it runs and ignoring presses during a read. Keyboard first: a key (a row in src/shared/keys/actions.ts) does the same. A failure shows the usual notice line and keeps the last numbers. Help within BLURB_WORD_LIMIT, docs/chat updated.

<!-- comment 2026-11-05T15:18:43.477Z -->

Shipped in #213: refresh icon after the Claude screen's meters and Alt+Shift+U re-measure now; spins, ignores presses mid-read, failure notice keeps last numbers. Refresh guard shared with market cards (single-flight.ts).
