---
id: df54d5b5-8368-4792-a3cd-113345a81b6c
title: Jobs give node a heap that fits their memory cap
column: Done
order: 16.71641791044776
priority: high
parent: null
branch: jobs-give-node-a-heap-that-fits-their-memor
pullRequest: 506
createdAt: 2026-11-30T19:31:51.570Z
updatedAt: 2026-11-30T20:21:24.472Z
finishedAt: 2026-11-30T20:21:24.472Z
---

Seen 2026-11-30 on v2.63.0: new-crm jobs j3, j7, j9 ('npm run type-check') ended exit 134, V8 FatalProcessOutOfMemory (SIGABRT, core dumped) at ~2.2G, far under the job scope's 8G high / 10G max; workers then retried by hand with node --max-old-space-size=6144 (j6, j10, j15). Node's default old-space limit is too small for new-crm's tsc, so every job that runs node without a flag dies of the heap, not of the cap. Ask: the job runner (and task runner) adds --max-old-space-size to NODE_OPTIONS when the command's environment doesn't already set one, sized from the job scope's MemoryHigh (e.g. 75% of it), so heap and cgroup agree; the agent's own NODE_OPTIONS wins. Same check for agent panes: whether their 3G/4G cap with node's default heap gives a crash or a kill first, and pick the one rule. Test it. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T19:37:59.394Z -->

Overlap: PR #504 (card 1f86fb72, pane temp folders) edits the same env lines in src/main/panes/pane-shells.ts, src/main/jobs/job-runner.ts, src/main/manager/task-runner.ts and src/main/chat/chat-sessions.ts. This card passes each door's start environment into ScopeRequest (heap flag set by systemd-run --setenv in scopes.ts); #504 adds TMPDIR to the same env objects. Conflicts are small: whichever lands second passes the merged env as ScopeRequest.environment. Took processes-decision-10.

<!-- comment 2026-11-30T20:02:04.668Z -->

Pull request #506 opened: Give node a heap that fits its scope's memory cap https://github.com/naeemba/dashboard/pull/506

<!-- comment 2026-11-30T20:20:21.532Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed: 2 below-floor threads fixed (f3489e16 adds a test that the job door hands its scope the asker's environment; 2b75f281 derives Caps from AgentCaps with full field names). Nothing open; CI green on the head commit.

<!-- comment 2026-11-30T20:21:24.390Z -->

Pull request #506 merged: Give node a heap that fits its scope's memory cap https://github.com/naeemba/dashboard/pull/506
