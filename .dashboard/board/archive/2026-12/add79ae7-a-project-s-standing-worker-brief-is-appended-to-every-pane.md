---
id: add79ae7-46e0-41b7-956c-371755fdacac
title: A project's standing worker brief is appended to every pane start there
column: Done
order: 517
priority: medium
parent: null
branch: a-project-s-standing-worker-brief-is-append
pullRequest: 613
createdAt: 2026-12-07T13:43:05.558Z
updatedAt: 2026-12-08T16:36:50.090Z
finishedAt: 2026-12-08T16:36:50.090Z
---

pragma's main typed 16 briefs (1.8k to 6.4k characters) repeating the same project rules by hand: "The shell is zsh: brace variables before a colon" (16 of 16), "No pnpm install or pnpm exec" (16), tsc through job run (12, already injected), "Codegraph has no index in this worktree; run from the main checkout" (7), never rebase or force-push (8). 800 to 1500 characters repeated per dispatch, and drift: 3 briefs omit the job queue, 9 the codegraph note.

Wanted: a per-project file (in .dashboard/) the app appends to every worker's prompt in that project, for pane start, run and ship; main is told it exists so it stops retyping. The worker prompt itself says when the worktree has no codegraph index and where the main checkout is. Keep it a file a person edits; no new screen.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T16:25:50.074Z -->

Pull request #613 opened: A project's .dashboard/worker-brief.md is added to every worker's instructions https://github.com/naeemba/dashboard/pull/613

<!-- comment 2026-12-08T16:35:19.175Z -->

Converged, ready to merge. The review loop ran 1 round and fixed 2 findings: the start test now uses separate project and worktree folders (f4338339), and a comment names worker.projectPath (b40b3e90). Nothing is open, and CI passed on the head commit.

<!-- comment 2026-12-08T16:36:50.061Z -->

Pull request #613 merged: A project's .dashboard/worker-brief.md is added to every worker's instructions https://github.com/naeemba/dashboard/pull/613
