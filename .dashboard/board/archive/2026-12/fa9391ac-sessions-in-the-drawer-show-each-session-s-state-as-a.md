---
id: fa9391ac-36b4-435f-ae4f-494e868996ab
title: Sessions in the drawer show each session's state as a coloured dot
column: Done
order: 597
priority: medium
parent: null
branch: sessions-in-the-drawer-show-each-session-s
pullRequest: 698
assignee: benyamin chehrazi
agent: terminal 6
createdAt: 2026-12-21T13:42:41.696Z
updatedAt: 2026-12-21T22:47:05.140Z
finishedAt: 2026-12-21T22:47:01.025Z
---

Benyamin asked (2026-12-21): in the drawer's Sessions panel (docs/drawer/README.md; the list of projects and their worker sessions), put a coloured dot before each row saying its state, for example:
- yellow: working
- red: needs an answer (blocked on a question or permission)
- green: done
- grey: waiting for a task / idle or closed

Read the state from where pane list / session list already get it (running, blocked, done, paused); never a second copy of the rule. A session whose pane is gone shows as closed. Colours also need a text label or tooltip for accessibility. Update the drawer README.

<!-- comment 2026-12-21T13:43:31.626Z -->

Benyamin added (2026-12-21): a session that is gone (its pane closed, its card Done or its PR merged) can be closed and removed from the Sessions list, by key and by mouse, and the app may clear them itself. What it did is kept as a short summary (title, outcome, PR link, date) in a new Memory section of the drawer, so the list stays short but the history stays readable. The summary comes from the worker's last report. A removed session can still be resumed from its Memory entry if Claude still has it.

<!-- comment 2026-12-21T17:36:20.754Z -->

Pull request #698 opened: Sessions in the drawer show each session's state as a coloured dot https://github.com/naeemba/dashboard/pull/698

<!-- comment 2026-12-21T22:47:00.959Z -->

Pull request #698 merged: Sessions in the drawer show each session's state as a coloured dot https://github.com/naeemba/dashboard/pull/698

<!-- comment 2026-12-21T22:47:05.006Z -->

Pull request #698 merged: Sessions in the drawer show each session's state as a coloured dot https://github.com/naeemba/dashboard/pull/698
