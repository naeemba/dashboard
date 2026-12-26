---
id: 6fb9abed-2580-467a-b27b-db67cfbb4913
title: After a restart, main is not told of a Claude worker whose turn was cut off
column: Backlog
order: 86
priority: medium
parent: null
createdAt: 2026-12-25T23:32:12.596Z
updatedAt: 2026-12-25T23:32:12.597Z
---

Found with 145f9511. When a worker's session ends with the app (the computer restarts, the screen or pane host dies), a worker in the middle of its turn comes back as done in pane list, the same as one that had finished, and its main hears nothing. An agent of the runner in the same place is reported (tellBack in agent-panes.ts).

No saved stop for a pane with turn 'lost' (turns-back.ts) means it was cut off, so ended() in session-requests.ts could tell main there. Watch for: the first launch after the update has no saved stops at all, and would report every worker once. A review cut off this way is to be weighed with review-restart.ts.
