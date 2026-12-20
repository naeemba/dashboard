---
id: a6edead2-6615-462c-9525-f729552e4dd4
title: "job run answers: the verdict is the last line too, a subagent is told the --wait form, and --wait is not backgrounded"
column: Done
order: 504
priority: medium
parent: null
branch: job-run-answers-the-verdict-is-the-last-lin
pullRequest: 599
createdAt: 2026-12-07T13:42:16.793Z
updatedAt: 2026-12-08T11:08:10.292Z
finishedAt: 2026-12-08T11:08:10.292Z
---

- Review subagents piped the answer through tail in 4 of 9 `job run --wait` calls; in 2 the header `job jNNN …: exit 0 after …` was cut and the pipe replaced the exit code with tail's. Both reported lint, typecheck and tests passing from the vitest summary alone. A failing job whose last 25 lines look clean would be reported as passing.
- A workflow subagent called the job_run MCP tool and got "End your turn now: its exit code… are typed into this session"; a subagent cannot end its turn and wait. It re-ran with --wait (tsc ran twice) and the first job's result woke the parent worker for a needless turn. Main then reported a false "rule slip" to the person.
- Two fixers passed run_in_background to `job run --wait` and had to tail the task output file.

Wanted: the verdict (`j893: exit 0`) printed as the last line as well as the first; job_run called from a subagent either waits and answers inline or answers "you are a subagent: use job run --wait in a call of its own"; the prompts name the --wait form for subagents; --wait says in its usage and its first line not to background or pipe it (or the Bash hook refuses a pipe after it, since the answer is already bounded).

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T10:55:11.493Z -->

Pull request #599 opened: Job results end on their verdict; the guard keeps a wait's answer whole https://github.com/naeemba/dashboard/pull/599

<!-- comment 2026-12-08T11:07:36.128Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 3: heredoc bodies stripped before the piped-wait check (b18b1fa8), job-wait refusals get their own friction kind and guard row (b65e245c), hook wiring for job_run tested (c63c37aa). Re-review found nothing new; 0 open. CI green on the head commit.

<!-- comment 2026-12-08T11:08:10.241Z -->

Pull request #599 merged: Job results end on their verdict; the guard keeps a wait's answer whole https://github.com/naeemba/dashboard/pull/599
