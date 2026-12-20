---
id: 8492c47d-cbb7-4734-9d26-73abb5c75b71
title: "job run --wait: a workflow subagent can wait on its job instead of polling"
column: Done
order: 445
priority: medium
parent: null
branch: job-run-wait-a-workflow-subagent-can-wait-o
pullRequest: 525
createdAt: 2026-12-02T11:18:28.233Z
updatedAt: 2026-12-03T12:16:30.965Z
finishedAt: 2026-12-03T12:16:30.965Z
---

From research card 68d3fd2f. A workflow subagent cannot end its turn and be woken by a job's result (it is typed into the parent session), so a pr-loop subagent polled 'until job list | grep ...; sleep 5', which the refusal forbids. Add 'job run --wait': registers the job, blocks until it ends, prints exit code and log path; holds no memory in the agent scope. The guard's refusal names it when the caller is a subagent (the hook input carries agent_id).

<!-- comment 2026-12-03T11:52:10.351Z -->

Pull request #525 opened: job run --wait: a workflow subagent waits on its job in its call https://github.com/naeemba/dashboard/pull/525

<!-- comment 2026-12-03T12:15:11.543Z -->

Review loop converged in 3 rounds (commits 4a356d8a, 3ca9d4c8). Windows CI then failed: the new --wait test expected a / log path. Fixed in c61e62da, and CI is green on it. Open: one out-of-scope thread at job-cli.ts:14 (old hand-written 600000 prompts, moved to the follow-up issue). The loop's local pnpm check never ran because the installed app predates --wait, so CI is the check. Converged, ready to merge.

<!-- comment 2026-12-03T12:16:30.931Z -->

Pull request #525 merged: job run --wait: a workflow subagent waits on its job in its call https://github.com/naeemba/dashboard/pull/525
