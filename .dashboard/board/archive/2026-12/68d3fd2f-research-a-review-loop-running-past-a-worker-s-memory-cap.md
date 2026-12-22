---
id: 68d3fd2f-ae8a-4044-9e1d-da307845972c
title: "Research: a review loop running past a worker's memory cap, and who resumes it"
column: Done
order: 16.73134328358209
priority: high
parent: null
branch: research-a-review-loop-running-past-a-worke
createdAt: 2026-12-02T11:08:17.655Z
updatedAt: 2026-12-02T11:16:56.556Z
finishedAt: 2026-12-02T11:16:56.556Z
---

Retro of 2.66 sessions (2026-12-02): ledger-cli-ui worker in pane 2 (scope agent-ledger-cli-ui-terminal-2-*) ran /pr-loop on PR #142; the kernel killed processes in its 4G scope 11 times between 00:24 and 00:57 local, Claude Code itself at 00:24 (the agent ended: dashboard.log 'agent in terminal 2 ended: ... SIGKILL (out of memory ...)'). A loop's subagents appear to run inside the worker's own Claude process, so a parallel review round grows the scope past 4G. Then resuming: a second ledger worker, to resume a loop that had stopped, sed-edited ~/.claude/workflows/pr-loop.js so cached prompts matched (JOB_RUNNER_RULE was added to prompts after the first run, so the resume missed its cache); separate card stops workers editing ~/.claude.
Research, no code: (1) measure a pr-loop's memory in a worker scope (memory.peak, per process, which process grows: the Claude process, subagent tool children, tsc/vitest children); (2) options: a larger share while a loop runs, loops in their own scope/pane, fewer parallel agents, or other; (3) who resumes a loop killed partway: the app (it already knows the agent died and the PR's loop state) rather than the agent; (4) the resume cache miss when pr-loop.js changes between runs is claude-pr-loop's, say what it should do. Evidence: kernel log of the previous boot (journalctl -k -b -1), dashboard.log, the ledger sessions. Output: a comment on this card with the measurement and a recommended design; move it to Done.

<!-- comment 2026-12-02T11:16:42.201Z -->

FINDINGS (kernel log of boot -1, dashboard.log, the ledger sessions and their workflow transcripts)

(1) Measurement: Claude did not grow; one vitest run in the scope did.
At every kill, from the kernel's per-process table (anon memory):
| kill (local) | scope | Claude | MCP servers | vitest | what ran it |
| 00:24:17 | opqd | 238M | ~226M | ~3.4G: 15 workers at 180-290M + one at 487M | loop's final-check subagent: `(pnpm lint ...); (pnpm exec vitest run 2>&1 / tail -8)` |
| 00:42:27 | wivy | 249M | ~260M | ~3.4G: 4 workers up to 877M each | worker itself, no loop: `npx vitest run <5 files>` printed "Tests 39 passed (50)", 11 tests silently gone |
| 00:56:24 | 1rrf | 213M | ~260M | ~3.4G: 9 workers at 400-450M | loop's fix subagent: `npx vitest run lib/journal` |
| 00:57:11 | 1rrf | 211M | ~260M | ~3.4G: 15 workers | same subagent: `rg -l ... / xargs npx vitest run` |
- Only 00:24 killed Claude: the kernel kills the biggest process first, and only after 3 vitest processes were gone was Claude (238M) the biggest.
- The loops never ran agents in parallel. Both runs (wf_ba1ab79f, wf_d9f82ed2) started each agent after the previous one ended. Workflow subagents run inside the one `claude` process. With 5-6 agents done, Claude was still 211-238M, about the same as a session with no loop (249M).
- Live today: 16 agent scopes have memory.peak of 0.4-1.0G each. new-crm's (6G cap) reach 2-3.5G, from jest.
- Without tests, a scope holds ~0.5G (Claude + MCP). That leaves ~3.5G. Vitest starts one worker per core, up to 16 here, at 0.2-0.9G each in ledger.

Why the guard let these through (checked with startsHeavyRun/heavyRunGuard on the exact commands):
- `pnpm exec vitest run`: refused.
- `(pnpm exec vitest run 2>&1 | tail -8)`: allowed. A `(` at the start makes the program `(pnpm`. Same for `(pnpm type-check ...)` and `(pnpm lint ...)`.
- `... | xargs npx vitest run`: allowed (xargs is not a launcher).
- `npx vitest run lib/journal` and `npx vitest run <5 files>`: allowed on purpose (one folder or files). Here that still meant 4-9 workers and OOM.
- Minor, the other way: `V=$(ls -d .../node_modules/vitest)` is refused as a whole vitest run.

(2) Options
- A larger cap while a loop runs: no. The loop adds nothing, and a 6G cap only moves the line. A 16-worker run in a bigger repo goes past it too.
- A loop in its own scope or pane: no. The memory belongs to the test run, not the loop.
- Fewer parallel agents: already one at a time.
- Recommended, all in the app:
  a. Close the guard gaps: strip a leading `(`/`{` in startsHeavyRun as heavyParts already does, and treat `xargs` as a launcher. Then a whole run in a subshell goes to the job queue (jobs.slice, 10G).
  b. Cap workers for targeted reruns: set `VITEST_MAX_WORKERS=2` in every agent scope's environment, beside the NODE_OPTIONS heap that systemd-run --setenv already sets (node-heap.ts). Vitest 5 reads this variable (vitest/dist: `if (process.env.VITEST_MAX_WORKERS) resolved.maxWorkers = ...`). A job scope does not set it, so whole runs keep every core. Two workers at the worst seen (877M) is ~1.8G + 0.5G base, under 4G. At 00:42, 4 workers were not. Jest has no such variable; that needs a separate card if new-crm hits its 6G cap.
  c. Give subagents a way to wait. A workflow subagent cannot end its turn and be woken by a job's result: the result is typed into the parent session. So a21fe819 polled `until job list | grep ...; sleep 5`, and the refusal it got forbids exactly that. Add `job run --wait`: it registers the job, blocks until it ends, and prints the exit code and log path. It holds no memory in the agent's scope. The refusal names it when the caller is a subagent (the hook input carries agent_id).

(3) Who resumes a killed loop: the app.
On 00:24 the app already logged the death with its cause and told main. Main then wrote a resume prompt by hand 36s later ("Resume the review loop on PR #142 ... startAt rereview"). The app has every input for that prompt: the card, the PR, its pane, the OOM ending (memoryEnding), and whether `Review loop finished:` is on the PR (review-finished.ts).
Design: a review whose agent ends uncleanly before `Review loop finished:` is restarted once by review-flow, with `startAt: "rereview"` when the PR already carries the loop's threads, and main is told "restarted after <ending>". A second unclean end in the same review stops there and tells main, so an OOM cannot repeat forever. Restarting the same run would OOM again, so (2a)/(2b) must ship first.

(4) The resume cache miss belongs to claude-pr-loop.
The second ledger worker stopped wf_d9f82ed2 and added JOB_RUNNER_RULE to every prompt in the installed pr-loop.js. resumeFromRunId then missed at the first call, so it hand-patched `cachedLabels`. That copy is now pr-loop.js.backup-20261202123931, and the installed copy matches the checkout again.
What it should do:
- Resume from the PR, not from the Workflow cache. The PR (commits, threads) is the loop's state. `startAt: "rereview"` already resumes from it, and the 00:24 resume used it without trouble. Make that the documented resume after a kill. Optionally pick it automatically when the PR has `Review loop started` with no `Review loop finished`.
- Say in its README that resumeFromRunId works only while pr-loop.js is unchanged between runs. A changed prompt reruns everything from the first changed call.
- Do not carry the memory rule in its prompts. The app's guard reaches subagents (hooks fire in them; 11 refusals in these transcripts) and is the one place to hold it, so no prompt edit between runs is needed. Subagents do not get the worker's --append-system-prompt (they ran suites until refused), so the guard's refusal is what teaches them. (2c) makes that refusal something they can follow.

Follow-up cards to file: (2a) guard gaps, (2b) VITEST_MAX_WORKERS in agent scopes, (2c) job run --wait for subagents, (3) app restarts a review killed partway, (4) claude-pr-loop resume docs and auto-rereview.
