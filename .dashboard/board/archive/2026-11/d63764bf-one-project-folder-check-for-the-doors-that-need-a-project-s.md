---
id: d63764bf-4c6f-4d83-9e25-358754df8919
title: One project-folder check for the doors that need a project's folder
column: Done
order: 394
priority: medium
parent: null
branch: one-project-folder-check-for-the-doors-that
pullRequest: 477
createdAt: 2026-11-29T01:56:19.095Z
updatedAt: 2026-11-29T02:59:37.180Z
finishedAt: 2026-11-29T02:59:37.180Z
---

Found while splitting chat-sessions.ts (#471): the same 'is there a project folder' check is written out by hand in drawer-ipc, browser-requests, the session actions, session-requests and pane-shells (chat-channels.ts now has one inProject guard). Each then does its own thing when the folder is missing, so the shared part is the check and its refusal text, not the fallback. Make one exported predicate and refusal (errors-rule-1), have every door call it, and keep each door's own fallback. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T02:42:07.667Z -->

PR #477. Doors routed through pageFolder/pageProject (projects/page-folder.ts): drawer sessions:resume, browser browserProject+paneIsOpen, session.branch/resume/rewind/reset, session command dispatch+run+unqueue, chat channels (inProject, chat:read, /export), chat sessions (send/start/open/conversation), pane editor socket, pane.open. Guard: page-folder.test.ts pins every .projectPath( and .project( call. Not scanned: main.ts/session-request-ports projectIn wiring. /resume now refuses instead of answering an output.

<!-- comment 2026-11-29T02:42:32.148Z -->

Pull request #477 opened: One project-folder check for the doors that need a page's folder https://github.com/naeemba/dashboard/pull/477

<!-- comment 2026-11-29T02:58:28.153Z -->

Review loop: converged, ready to merge. 1 round, 2 low findings both fixed (f332b022: the guard now pins the paneProject alias in session-requests.ts and the ownWorktree fallback; 9e583d3c: the errors-rule-1 grep in docs/errors/hard-rules.md now finds pageFolder). Final check accepted both. No conflicts, CI green on the head commit.

<!-- comment 2026-11-29T02:59:37.116Z -->

Pull request #477 merged: One project-folder check for the doors that need a page's folder https://github.com/naeemba/dashboard/pull/477
