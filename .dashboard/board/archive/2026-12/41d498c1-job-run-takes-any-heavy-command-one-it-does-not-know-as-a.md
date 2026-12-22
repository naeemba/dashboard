---
id: 41d498c1-fe5f-4376-8b2d-4dc7dc17e178
title: job run takes any heavy command; one it does not know as a check is judged by auto mode, not pre-approved
column: Done
order: 16.920398009950247
priority: high
parent: null
branch: job-run-takes-any-heavy-command-one-it-does
pullRequest: 649
createdAt: 2026-12-19T16:10:49.514Z
updatedAt: 2026-12-19T18:09:17.912Z
finishedAt: 2026-12-19T18:09:17.912Z
---

Today `job run` refuses anything that is not a suite, build, typecheck or lint it knows ("not a whole suite, build, typecheck or lint the job queue knows ... run it in your own call"). So a heavy one-off command has no door: the agent runs it in its own Bash call, under its session's memory cap. On 2026-12-19 main ran `codegraph index` for new-crm that way, the kernel killed it at main's 4G scope cap (3.3G), and the index was left truncated. Friction entry from main-dashboard, same day.

The refusal exists for a real reason (jobs-decision-6): the `job` command is allowed with no auto mode verdict (dispatch.ts), so the queue must not run an arbitrary line minutes later with nobody judging it (`job run -- 'pnpm check && git push --force origin main'`).

The user agreed on this design:
- A command the queue knows as a check (`runsHeavy` and `onlyChecks` as today) stays pre-approved, exactly as now.
- Any other command is accepted too, but that `job run` call is not pre-approved: it goes through auto mode's normal review of the Bash call, which sees the quoted command. Approved, it runs in the queue under the queue's memory and load budget (jobs.memoryGigabytes, slots). Denied, it is what running it directly would have been.
- The never-ending runs jobs-decision-6 refuses (dev servers, watchers) stay refused.
- The refusal text and the main and worker instructions ("A check of no kind the queue knows ... runs in your own call too: job run refuses it") change to send heavy unknown commands to the queue.

Done when: `job run -- 'codegraph index .'` is accepted and runs as a job; a known check is still allowed with no verdict; an unknown command's call is left to auto mode (test the decision in the module that makes it); the docs (docs/jobs decisions and README, and the system prompt lines) say so. Record it as a new jobs decision.

After it ships, main re-runs new-crm's `codegraph index` through the queue.

<!-- comment 2026-12-19T16:40:16.776Z -->

Pull request #649 opened: Take any command that ends in job run; auto mode judges one that is no known check https://github.com/naeemba/dashboard/pull/649

<!-- comment 2026-12-19T17:00:09.914Z -->

Review loop converged in 2 rounds, ready to merge. Round 1: auto-allow only a command passed as one word (blocks bash glob expansion into sh -c), jobs-decision-14 points at decision-16, dispatch.test wording. Round 2: the allow requires the raw word to be one single-quoted string ('pnpm check '* now goes to auto mode), and the word count comes from parseJobCommand (job run -- --wait 'pnpm check' no longer allowed). Nothing open; CI green on head.

<!-- comment 2026-12-19T18:09:17.869Z -->

Pull request #649 merged: Take any command that ends in job run; auto mode judges one that is no known check https://github.com/naeemba/dashboard/pull/649
