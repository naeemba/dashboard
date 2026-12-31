---
id: a02805d6-3e84-45b5-b5a8-3a8b9ccaa325
title: "[Improve] The job queue's look at the machine no longer holds the app"
column: Done
order: 850
priority: low
milestone: v3
parent: null
branch: improve-the-job-queue-s-look-at-the-machine
pullRequest: 873
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T09:56:48.382Z
updatedAt: 2026-12-31T10:41:05.330Z
finishedAt: 2026-12-31T10:41:05.330Z
---

- Now: each look of the job queue reads `/proc` synchronously, and the app stops meanwhile. In one hour of real use the queue's `drain` calling `readMachine` took 12.0 s of the main process's busy time, 15% of what main did, and once held it for 0.18 s. Nearly all of it is `procProcesses`, which reads the `cmdline` and `comm` of every process one after the other.
- Better: a look at the machine does not hold main. The smallest fix wins. Two examples, not decided:
  - Ask the cheap questions first (load, memory, the queue's own running jobs) and read `/proc` only when they would let a job start.
  - Read `/proc` without blocking.
- Not the fix: looking only while a job is queued. The timer already does that.
- Seen in the code, for whoever picks the fix:
  - Cheap questions first only skips the scan when they hold the job. A look that goes on to read `/proc` still costs the full scan, so check it against the 10 ms below.
  - `machineHold` ignores load and memory when nothing runs, in the queue or outside it. With no job of the queue's running, only `/proc` tells whether that is so.
  - `job list`, the answer to `job run` and the manager's queues screen take the same look as `drain`, and show the outside runs in why a job waits.
- Keep:
  - A job never starts beside a heavy run outside the queue that the gate counts today.
  - Two looks at once never start more jobs than the limit. Today a look is synchronous, so two cannot overlap; one that awaits can.
  - The other callers of `procProcesses` work as before: the guards (`src/main/workflow/guard-program.ts`) and the watchdog (`src/main/workers/watchdog-readings.ts`).
- Done when: one look holds main for under 10 ms with about 500 processes, measured before and after.
- If we leave it: while a job waits, the app looks every 5 s and stops for each look, up to 0.18 s in the recording.
- Where: `src/main/processes/process-table.ts` (`procProcesses`), `src/main/jobs/job-gate.ts` (`readMachine`), `src/main/jobs/jobs.ts` (`nextJob`, `machineHold`), `src/main/actions/job/job-queue.ts` (`drain`, `look`)
- Found in: a one-hour recording of real use at v3 alpha 3, on 2026-12-31. From the same recording: 73e5c9e9.

<!-- comment 2026-12-31T10:13:45.339Z -->

Pull request #873 (https://github.com/naeemba/dashboard/pull/873), commit 5ab6b7085, not merged; CI not waited for.
Fix: the queue reads /proc 50 processes at a time and lets the app run in between (procProcessesInTurns), one look at a time (drain in job-queue.ts). Reading each file with a promise was tried and held main longer.
Side effect: job list, the answer to job run and the queues screen show why a job waits from the last look, up to about 5 s old.
Measured, longest hold per look with 500 processes, load 15-25, 3 runs of 100 looks: before median 13.9-25.4 ms, p95 20.8-80.7, worst 30.7-152.5; after median 3.7-4.7, p95 7.1-10.0, worst 9.9-30.9. So not every look is under 10 ms on a busy machine: the worst in two of three runs were 11.0 and 30.9 ms. Measured before the one-look-at-a-time rule was added; that rule does not change how one look reads.
Kept: the count of outside heavy runs, the job limit when looks overlap (tested), and procProcesses for the guards and watchdog. pnpm check passes. Not tried in the installed app, which needs a rebuild and restart.

<!-- comment 2026-12-31T10:13:49.309Z -->

Ship passed: PR #873 is open: a look now holds main for about 4-5 ms (median) with 500 processes, down from 14-25 ms. Rare looks on a busy machine still pass 10 ms (worst 30.9 ms). Needs human review; CI not waited for.

<!-- comment 2026-12-31T10:14:04.416Z -->

Pull request #873 opened: [Improve] Keep the app going while the job queue looks at the machine https://github.com/naeemba/dashboard/pull/873

<!-- comment 2026-12-31T10:39:29.717Z -->

Review loop on #873, now at db31ec139: all 7 CI checks pass, no conflicts, no open threads, not merged.
Fixed: the 10 ms test depended on machine load, now it counts event loop turns (c084d651b); a new test that /proc is not read while the only queued job's worktree is busy (c084d651b); the missing line in docs/jobs/history.md (db31ec139); drain uses the shared oneAtATime() instead of its own chain (59cb3a938). The PR description's Tested section is updated.
Dropped by the review, not fixed: job run can answer 'queued 0th' when the job is cancelled or fails to start during its first look (its result still arrives); a second pane registering the same command during that look is not told why the job waits.
One local pnpm check had a 5 s timeout in letter-keys.test.ts, untouched here, at load about 40; it passes alone and in CI.
For the person: the PR asks for a human review, since it changes when jobs start. Decide whether 'usually under 10 ms' is enough: median 3.7-4.7 ms, worst look 30.9 ms. Not tried in the installed app, which needs a rebuild and restart.

<!-- comment 2026-12-31T10:39:33.450Z -->

Review passed: PR #873 is ready for a person's review: all 4 review comments are fixed and all 7 CI checks pass. To decide: is a look usually under 10 ms enough (median about 4 ms, worst 30.9 ms)? Not tried in the installed app.

<!-- comment 2026-12-31T10:41:05.330Z -->

Pull request #873 merged: [Improve] Keep the app going while the job queue looks at the machine https://github.com/naeemba/dashboard/pull/873
