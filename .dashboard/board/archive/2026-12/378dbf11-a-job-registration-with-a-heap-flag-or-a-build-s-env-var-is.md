---
id: 378dbf11-f7ee-4445-b676-b53db079370b
title: A job registration with a heap flag or a build's env var is refused, and the agent registers it again
column: Done
order: 429
priority: medium
parent: null
branch: a-job-registration-with-a-heap-flag-or-a-bu
pullRequest: 509
createdAt: 2026-12-01T09:06:41.755Z
updatedAt: 2026-12-01T09:42:06.834Z
finishedAt: 2026-12-01T09:42:06.834Z
---

Retro of 2.64.0 sessions (2026-12-01, 02:09-12:15): 13 job run registrations refused.
- 9 of 13 carried NODE_OPTIONS=--max-old-space-size=N (habit from before #506). The app already sets the job's heap (6144M), but the refusal never says so, so each agent rewrote and re-registered. Fix where the refusal is decided: either accept a NODE_OPTIONS heap flag and drop it (the app's heap wins), or name the heap the app sets in the refusal text. Pick the one that keeps the rule a single predicate (errors-rule-1).
- 'npm run type-check:backend' (new-crm root script, a typecheck) was refused; find why, likely the colon in the script name. Fix it.
- 'BUILD_PATH=/tmp/x npm run build -w frontend' was refused: a build that needs an env var it cannot run through the queue. Decide whether a plain VAR=value before the program (not NODE_OPTIONS code flags, not a code path) is allowed, and record the decision.
- j90: 'cd backend && npm run type-check' registered from inside backend ran 0s and exit 1; check whether a cd into a folder that does not exist from the job's folder could be refused at registration instead.
Also: the pane guard's refusal for a chained 'sed -i ... && npx tsc' drops the edit too (14 times); make the refusal say the whole call did not run, so the edit is redone or split off, if it does not already.
Evidence: /tmp/retro264/ scans. Docs: jobs feature docs.

<!-- comment 2026-12-01T09:19:06.529Z -->

Pull request #509 opened: A job takes a plain VAR=value and type-check:backend, names the heap when it refuses NODE_OPTIONS, refuses a cd to a missing folder https://github.com/naeemba/dashboard/pull/509

<!-- comment 2026-12-01T09:41:07.218Z -->

Review loop: floor-addressed after 2 rounds; converged, ready to merge. Round 1 fixed 5 threads (missingFolder reads only cds before the first run; NODE_OPTIONS refusal names the heap on Linux plus a by-hand form). Round 2 fixed 4 low/nit threads (by-hand heap hint shows a .js path, cd a || cd b not refused, README matches jobs-decision-8, comment width); final check accepted all. CI then failed on windows: the new missingFolder tests used POSIX paths; d1eb00a7 makes them resolve per platform. CI green on d1eb00a7. Nothing open.

<!-- comment 2026-12-01T09:42:06.798Z -->

Pull request #509 merged: A job takes a plain VAR=value and type-check:backend, names the heap when it refuses NODE_OPTIONS, refuses a cd to a missing folder https://github.com/naeemba/dashboard/pull/509
