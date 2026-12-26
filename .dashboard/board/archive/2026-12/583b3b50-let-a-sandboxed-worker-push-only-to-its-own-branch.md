---
id: 583b3b50-5745-40c4-830b-2737e3573a21
title: Let a sandboxed worker push only to its own branch
column: Done
order: 796
priority: medium
parent: null
branch: let-a-sandboxed-worker-push-only-to-its-own
pullRequest: 801
assignee: Naeem Baghi
agent: terminal 13
createdAt: 2026-12-25T13:02:29.339Z
updatedAt: 2026-12-25T23:47:24.087Z
finishedAt: 2026-12-25T23:46:41.708Z
---

**[medium]** [out-of-scope] A worker in the sandbox can push to any branch while `pushing` is open, also to another card's. The door passes the push on without asking which branch it is for (`docs/sandbox/README.md`, "With `workerMerging` closed and pushing open…", says the same of main).

What happens: a worker on the card "Fix login" runs `git push origin HEAD:add-search`. The branch `add-search` belongs to a card that no agent in the sandbox worked on, so the app starts its review by itself, and the worker's code runs outside the sandbox with the person's rights. #777 holds such a review back only where the worktree's own record says that an agent in the sandbox worked there, or where the pull request is on another branch than the card's.

One way: a worker pushes only to the branch it was started on, as `workerMerging` already limits its merge (`mayMergeFor` in `src/main/door/forge-command.ts`).

Found by reading the code; not run against a real remote.

Issue: https://github.com/naeemba/dashboard/issues/779
Review: https://github.com/naeemba/dashboard/pull/777#issuecomment-8066964156

<!-- comment 2026-12-25T23:11:20.584Z -->

Pull request #801 opened: Let a sandboxed worker push only to its own branch https://github.com/naeemba/dashboard/pull/801

<!-- comment 2026-12-25T23:27:29.589Z -->

No review worktree: 1:11 is idle (done) and holds /home/sharp/Workspace/personal/dashboard.worktrees/let-a-sandboxed-worker-push-only-to-its-own: pane send 1:11 to continue it, or pane release 1:11

<!-- comment 2026-12-25T23:44:42.593Z -->

Converged, ready to merge. The review loop on #801 ran 2 rounds: 4 findings, all fixed (d050e0d31, 29afeed51, f482b352c, 16da641c5), no thread open. origin/main was merged in afterwards without conflicts (ba88be444), and CI passed on that commit.

<!-- comment 2026-12-25T23:46:41.310Z -->

Pull request #801 merged: Let a sandboxed worker push only to its own branch https://github.com/naeemba/dashboard/pull/801

<!-- comment 2026-12-25T23:47:24.009Z -->

Pull request #801 merged: Let a sandboxed worker push only to its own branch https://github.com/naeemba/dashboard/pull/801
