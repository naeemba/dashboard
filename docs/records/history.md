# Records: history

One line per merged change: date and why.

- 2026-12-25 — One SQLite file for the app's own records, with numbered layout
  steps, copies before a change and a table of events: the first piece of v3's
  groundwork, before the state in a dozen JSON files moves in
- 2026-12-25 — The layout, the queue, the sessions, held notices, browser tabs, snoozes and token
  counts are in the records, read in once from 2.x's files: a dozen files could each be half written
  or disagree, and v3's next stages need them in one place
- 2026-12-25 — Tables for the agents' sessions and what was said in them, copied from the runner's
  files, and each project's own git folder
- 2026-12-25 — A `messages` table, which takes over the held notices from `state`: what is on its
  way to a session outlives a quit (messages-decision-1)
- 2026-12-25 — An index of what the person said to the agents: the search of earlier prompts
  read every word any agent of the project ever said
- 2026-12-25 — The secret of the agents' line to the app is kept, so an agent that outlives the app
  is known to the next launch (command-decision-19)
- 2026-12-30 — A record is saved without waiting for the disk: each save held main, 503 ms of 8 s
  with three OpenCode agents at work (records-decision-1)
