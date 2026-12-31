---
id: 63e90b0d-5fa1-4f49-980e-25bed7efef56
title: "[Improve] Main pane: fold the \"Needs you / To check / Running\" box, and leave workers' failed jobs out of it"
column: Backlog
order: 146
priority: high
milestone: v3
parent: null
createdAt: 2026-12-31T14:25:44.074Z
updatedAt: 2026-12-31T14:25:44.074Z
---

- Now: with five workers busy, the box above main's chat takes a large part of the pane. In one real case it showed one question and five "job failed" rows of workers' own jobs (`pnpm check`, `pnpm run package`). A worker sees its own job fail and deals with it, so the person has nothing to do there, and the rows stay after the worker has fixed it.
- Better, agreed with the person:
  1. The box can be folded to one line and opened again, with a key and by clicking that line. Open, it looks as it does today.
  2. Folded, the line sums up what is in it, for example "1 needs you · 5 to check · 4 workers: 3 working". A part with nothing in it is left out. With nothing in the box at all, it is not shown, as today.
  3. It stays the way the person left it, also after a restart of the app.
  4. When something new needs the person while it is folded, it stays folded and the "needs you" part of the line lights up. It never opens by itself.
  5. A job that failed in a worker's pane no longer makes a "To check" row, and is not counted. A worker that cannot solve it asks, and that shows under "Needs you". Every other row stays: main's own failed jobs, a pull request whose checks failed, the workers line.
- Not included: any other change to what the rows say, a limit on the number of rows, the worker panes' own strips.
- If we leave it: the box keeps taking the room of main's chat for rows the person can do nothing about.
- Where: `src/renderer/chat/chat-needs.ts` (which rows), `src/renderer/chat/chat-needs-strip.ts` (the strip), `docs/chat/README.md`. The key goes through the actions table (`src/shared/keys/actions.ts`) and the help, as the project's rules say. The builder picks a free key and names it in the pull request.
- Builds on: cards 9017016c (https://github.com/naeemba/dashboard/pull/872) and a8722abf (https://github.com/naeemba/dashboard/pull/878), which added the strip.
