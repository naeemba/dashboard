---
id: d99c15db-02ee-4a17-9d8d-94dbc7af4162
title: A card's pull request opens even when main has not asked gh about it since the restart
column: Doing
order: 4
priority: low
parent: null
branch: a-card-s-pull-request-opens-even-when-main
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-20T18:54:14.942Z
updatedAt: 2026-12-22T12:36:36.434Z
---

The card's window (267d7e0d) links a pull request through the address main holds from its last gh answer for the card's branch. A card that left the followed set before a restart (merged, a day in Done, Cancelled) has none, so its Pull request field shows #N · merged and Enter does nothing. Build the address from the project's web address (gh repo view --json url, or glab's) and the number instead, which also makes the manager queue's #N openable.
