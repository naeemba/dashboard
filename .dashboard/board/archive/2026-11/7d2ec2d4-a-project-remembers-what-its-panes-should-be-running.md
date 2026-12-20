---
id: 7d2ec2d4-45b9-4964-9d06-e78c9b4dc73e
title: A project remembers what its panes should be running
column: Cancelled
order: 2
priority: low
parent: null
updatedAt: 2026-11-09T15:12:44.483Z
finishedAt: 2026-11-09T15:12:44.483Z
---

Pane 1 runs the dev server, pane 2 the test watcher, pane 3 claude, stored with the project. The session card put the layout back and left this out on purpose -- same projects, same order, same view, same focused pane, and five empty shells. So every morning the same three commands go into the same three panes by hand.

Sending a command to a pane is plumbing that already exists. The new parts are where the commands are kept and when they fire: on launch, on opening the project, or only when asked.

The question that decides the design is what happens when something is already running. Reopen a project that is already open and `npm run dev` must not go into the pane that is running it -- you get a port already in use, or worse, two of them. Knowing whether a pane is busy is the same thing the send-to-many-panes card needs and does not have.

Only the last bit belongs to the manager page -- start all, stop all, one place to see what is up. The storing and running half stands on its own.

Decided: a command runs only into a fresh pane, never into one that already has something in it. Low for now, nothing runs locally today.
