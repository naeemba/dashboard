---
id: a02805d6-3e84-45b5-b5a8-3a8b9ccaa325
title: "[Improve] The job queue's look at the machine no longer holds the app"
column: Ship
order: 1
priority: low
milestone: v3
parent: null
branch: improve-the-job-queue-s-look-at-the-machine
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-31T09:56:48.382Z
updatedAt: 2026-12-31T09:57:27.780Z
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
