---
id: 5ba68c32-e3cd-43c7-938a-cbea569e833b
title: "Research: what agents still do by hand that the app could do for them"
column: Done
order: 435
priority: medium
parent: null
branch: research-what-agents-still-do-by-hand-that
createdAt: 2026-12-02T11:08:50.333Z
updatedAt: 2026-12-02T11:19:38.978Z
finishedAt: 2026-12-02T11:19:38.978Z
---

User ask 2026-12-02: take work off the agents' shoulders and put it on the app; make the CLI, MCP tools and their answers easier for an agent. Principle from the user: agents only register and wait; anything that is pure logic belongs to the app.
Sweep the sessions since 2.66.0 (Claude logs under ~/.claude/projects/*/ newer than 2026-12-01 22:02 local, 52 sessions; skip main-dashboard's 43c16374) for: retries after a refusal and what the second call changed; polling or sleep loops; multi-step dances (pr ready --undo, pane report then release, board show before work, pr wait then land); repeated lookups an answer could have carried; commands that failed for a wrong flag or folder; reading the app's own files or logs instead of a command; CLI/MCP answers an agent had to parse or misread.
Seeds from main's retro, to confirm or drop with numbers: (a) a whole-suite Bash call is refused 32 times; could the guard register it as a job and answer 'registered jN' instead of refusing, when the call is that run and nothing else; (b) NODE_OPTIONS heap flags in job run, 7 of 13 refusals: accept and drop the flag, the app's heap applies; (c) a review loop killed partway is resumed by an agent by hand; (d) the release's macOS leg got no runner for 15 min and was cancelled twice; release.sh could re-run it itself.
Output: a ranked list on this card (comment), each with its count, what the agent does now, what the app would do, and the file it lives in; recommended cards. No code. Move to Done when posted.

<!-- comment 2026-12-02T11:19:07.755Z -->

Sweep, 2026-12-02: 51 worker and main sessions with calls after 2.66.0 (2026-12-01 22:02 local), 2,725 tool calls, main-dashboard 43c16374 left out. Only calls timestamped after the release count: the long main sessions (new-crm cb89e511 dates from 2026-10-30) would otherwise add ~9,500 old calls, plus their api-request-blob duplicates.

Ranked by calls saved. Each entry: count · what the agent does now · what the app would do · file.

1. Reporting to main: 41 `ToolSearch select:SendMessage` + 47 SendMessage, in 41 sessions. Every worker loads the deferred tool and then retypes its final summary to main. App: when a pane started with "report to main" ends its turn with nothing left in the background, deliver its last message to main itself, as a notice. Then the worker sends nothing. src/main/workers/stop-notices.ts (+ the work-card skill's report step).

2. Reading job logs after a job ends: 26 greps of ~/.config/Dashboard/jobs/jN.log in 12 sessions, nearly all `grep ^FAIL`, `grep -c 'error TS'`, `grep -B4 ' error '`. A failing jest/vitest/tsc/eslint run's last lines are its summary, not what failed. App: the job-finished message leads with a "Failed:" block it pulls from the log (FAIL file lines, `error TSnnnn` count and first few, eslint error lines, capped), then the tail. src/shared/jobs/job-result.ts, src/main/jobs/job-runner.ts.

3. Whole-suite guard refusals (seed a): 33 in 17 sessions (main counted 32). Breakdown: 22 were an edit (python heredoc, sed, cat >) and a test run on one line; the agent's next call was the same line minus the run, as told. 7 were the run alone with 2+ folders, a whole run by design (wholeRun). 1 was a bare whole run. 1 was a false positive: `V=./node_modules/.bin/vitest; F=src/…/public-quote.test.ts; $V run $F` is one file, but the guard can't see through the variables.
   Seed (a) as written covers 8 of 33. Rewriting the call into `job run` (a hook's updatedInput) is ruled out: rtk's own rewrite already makes auto mode give "no verdict" on 19 calls in 15 sessions (#9). What would work: when the call is the run and nothing else, the guard registers it itself and refuses with "registered jN, end your turn". That saves one call for each of the 8. Registering for the 22 edit+run lines would test code before the edit is made, so those keep the refusal. src/main/workflow/heavy-runs.ts (heavyRunGuard).

4. `job run` refusals: 8 in 6 sessions (7 Bash, 1 MCP). Seed (b) confirmed: NODE_OPTIONS heap in 4 of 8 (`export NODE_OPTIONS=--max-old-space-size=6144 && …`, `NODE_OPTIONS=--max-old-space-size=12288 tsc`). App: drop a NODE_OPTIONS heap flag and run, since its heap applies (or move it before the .js the way the refusal already explains). The other 3 refusals are `npm ci` / `pnpm install --frozen-lockfile` chained before the checks in a fresh worktree; each was dropped and retried. Separately, 3 jobs failed with "job run starts in <worktree>/backoffice … where its cd finds no …": the agent was in a subfolder and registered `cd backend && …`. App: try a relative cd against the worktree root when it isn't found from the folder the job was registered in. src/main/actions/job/job-queue.ts.

5. Card lookup at start: 47 `board show` in 37 sessions (31 once). The pane is started with only the id, and its first call reads the card back. App: put title, priority, notes and subtasks in the prompt it already writes. A bug in the same place: all 3 ledger-cli-ui worktree sessions got `no card with id`, because that repository doesn't commit .dashboard/, so the worktree has no board and projectRoot stops at the worktree. Each then spent 2–3 calls finding `--project ledger-cli-ui`, and one made its board comment from the main checkout. App: a worktree with no .dashboard resolves to its checkout's board. src/main/board/board-target.ts (+ the prompt builder in src/main/ship/ship.ts).

6. Checking for overlap before work: 22 in-flight checks (`list --column Doing; list --column Review; gh pr list`) in 16 sessions, then 9 `gh pr view --json files` and 8 `git diff --stat origin/main...<branch>`. 39 calls total. The app knows every in-flight card's branch. It could intersect changed files at dispatch and put any overlap in the prompt, or comment it on the card. src/main/ship/ship.ts (+ the work-card skill).

7. Starting the review loop: 17 runs of the same dance in 17 sessions: read isDraft, `pr ready --undo`, comment "Review loop started…". The app starts that review (review-flow.ts startReview), so it can mark the draft and post the comment before the agent's first turn. src/main/ship/review-flow.ts, ~/.claude/commands/pr-loop.md steps 1–2 (dotfiles).

8. Release macOS leg (seed d) confirmed: in 3 of the last 3 releases (all on 2026-12-01), attempt 1's macOS leg had no runner (runner_name empty, 0 steps). It was cancelled at 15:00 each time and re-run as attempt 2. The 6 releases before succeeded on the first try. release.sh stops with "Re-run the failed jobs, then --resume". It could run `gh run rerun --failed` itself, once, when the only failed leg is a cancelled one with zero steps, and keep watching. scripts/release.sh, scripts/release-checks-step.mjs.

9. Auto mode "no verdict" after rtk rewrites a call: 19 failures in 15 sessions (11 "a hook changed this call's input", 7 "another call in this response was changed", 1 Workflow). Each was re-issued as the rtk-prefixed command. Not the app's: rtk's PreToolUse hook (dotfiles). It is also why #3 can't rewrite.

10. Docs id numbering: 8 calls in 4 sessions run the `for n in $(gh pr list…); do gh pr diff $n; done | grep` loop, one of them exiting 128 on FETCH_HEAD. Pure logic: `dashboard docs next-id <feature> <decision|rule>` over origin/main and open PRs. New file under src/main/command/.

11. Review loop resumed by hand (seed c): in this window, 2 `resumeFromRunId` and 1 `startAt=rereview` in 2 sessions, and 7 reads of a workflow journal.json in 4 sessions. Card 68d3fd2f (Research: a review loop running past a worker's memory cap) covers this; left to it.

Dropped, with numbers: foreground sleep, 21 calls, mostly waits for docker/postgres to come up. Background task .output reads, 40 calls in 11 sessions, are dev-server logs and OTP links, not the app's. Version-mismatch refusals: 0 in the window. `pr wait` (19 calls) and `pr land` (17): no failures, no retries.

Recommended cards, in order:
- Deliver a worker's last message to main when its turn ends (#1).
- Job-finished message lists what failed (#2).
- Board in a worktree of a project whose board isn't committed reads the checkout's board (#5 bug).
- Prompt carries the card and in-flight overlap (#5, #6).
- App does the review loop's draft and "started" comment (#7).
- job run: drop the NODE_OPTIONS heap; resolve a relative cd from the worktree root (#4).
- Guard registers a lone whole run itself; see through `$V run $F` (#3).
- release.sh re-runs a runnerless macOS leg once (#8).
- `docs next-id` verb (#10).
- dotfiles: rtk rewrite vs auto mode (#9).
