---
id: 01357c34-6747-487b-a442-7d504672db91
title: "[Improve] Sending one changed card to the remote no longer parses the whole board"
column: Ship
order: 4
priority: high
milestone: v3
parent: null
branch: improve-sending-one-changed-card-to-the-rem
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-30T14:57:24.206Z
updatedAt: 2026-12-30T15:06:05.869Z
---

- Now: each board sync (a card moved or commented by the app or the command) reads the fetched board out of a temporary work folder. Every card file there is new to `readBoard`'s memory, so all 800 or so cards are parsed again. That held the main process for 0.3 to 0.4 s each time, about 5 s in 50 minutes, and with workflows it happens on every move.
- Better: only the cards that differ from what is already known are parsed, for example by git's own id of each file.
- Keep: the scratch copy stays as safe as today. A wrongly remembered card would be pushed for everyone.
- Done when: a sync of one changed card on a board of 800 cards parses that card and not the others; what is written and pushed is the same as before, with a test; before and after numbers are in `docs/performance/history.md`.
- If we leave it: the app stops for 0.3 to 0.4 s on every card move or comment.
- Where: `src/main/board/board-publish-git.ts` (`boardAt`)
- Found in: a 50-minute CPU recording of the installed app at v3.0.0-alpha.2 with real projects, 2026-12-30
