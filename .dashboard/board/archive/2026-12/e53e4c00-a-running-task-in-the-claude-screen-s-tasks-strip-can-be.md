---
id: e53e4c00-0b2a-43af-bd56-3cb64092b92a
title: A running task in the Claude screen's Tasks strip can be stopped by the person
column: Done
order: 593
priority: medium
parent: null
branch: a-running-task-in-the-claude-screen-s-tasks
pullRequest: 694
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-21T15:40:33.136Z
updatedAt: 2026-12-21T22:29:06.729Z
finishedAt: 2026-12-21T22:29:01.690Z
---

Benyamin asked, through main-smokey-shop (2026-12-21): the Claude screen's 'Tasks · 1 running' strip showed a background Bash ('Serve the QA gallery folder on localhost:8190 · shell command · running · 7m05s') with no way to stop it; he had to ask the session.

Wanted:
- Each running task row (background shell command, background agent, workflow or job if shown there) can be stopped: keyboard first (a row the arrow keys reach, Enter or a key stops it, conventions-rule-1), and a click.
- Stopping does what TaskStop does: ends that task only, and the session is told the person stopped it.
- A confirmation if the task is an agent or workflow (losing work), none for a shell command? Decide and record it.
- Docs: docs/chat README; help dialog and actions.ts if a key is added (keys-rule-2).

<!-- comment 2026-12-21T15:51:42.588Z -->

Pull request #694 opened: Task panel: a running row's ■ stops it; an agent or workflow asks first https://github.com/naeemba/dashboard/pull/694

<!-- comment 2026-12-21T15:52:19.748Z -->

Pull request #694 opened: Task panel: a running row's ■ stops it; an agent or workflow asks first https://github.com/naeemba/dashboard/pull/694

<!-- comment 2026-12-21T22:29:01.616Z -->

Pull request #694 merged: Task panel: a running row's ✕ stops it; all but a shell command or a Monitor ask first https://github.com/naeemba/dashboard/pull/694

<!-- comment 2026-12-21T22:29:06.586Z -->

Pull request #694 merged: Task panel: a running row's ✕ stops it; all but a shell command or a Monitor ask first https://github.com/naeemba/dashboard/pull/694
