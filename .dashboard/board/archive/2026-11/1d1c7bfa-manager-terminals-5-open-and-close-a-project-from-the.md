---
id: 1d1c7bfa-8698-46b2-bebf-ca09fe9e0371
title: "Manager terminals 5: open and close a project from the command"
column: Done
order: 16.114427860696516
priority: high
parent: null
branch: work-board-card-1d1c7bfa-8698-46b2-bebf-ca0
pullRequest: 159
updatedAt: 2026-11-01T15:53:07.098Z
finishedAt: 2026-11-01T15:53:07.098Z
---

Part of the parent card 'Manager terminals: ask the dashboard about any project and dispatch work into it'. dashboard project open|close <name|aka>. Close uses the app's own refusal: refused while any pane in the project is busy, naming it; otherwise closes with no confirm dialog. Open adds the page the way the project picker does.

<!-- comment 2026-11-01T14:19:22.578Z -->

PR #159: dashboard project open|close <name|aka>. After #158 merged: one open step (openProject in main.ts) and one name lookup (projectNamed in project-named.ts, now also refusing a relative path) serve the picker, pane claim --project and project open/close; project-requests.ts wraps sessionRequests on the session socket.

<!-- comment 2026-11-01T15:53:07.098Z -->

Shipped in PR #159: dashboard project open|close <name|aka>; close refuses while any pane is busy, otherwise closes with no dialog. Open and name lookup shared with #158 (openProject, projectNamed).
