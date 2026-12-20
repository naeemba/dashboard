---
id: a5959025-5749-4bb7-b344-e859372b34e6
title: "Friction log fixes from its first day: levels, duplicates, demo kills, package build, folder runs"
column: Done
order: 462
priority: medium
parent: null
branch: friction-log-fixes-from-its-first-day-level
pullRequest: 547
createdAt: 2026-12-04T13:10:33.453Z
updatedAt: 2026-12-04T14:44:19.653Z
finishedAt: 2026-12-04T14:44:19.653Z
---

From main's read of the Feedback tab 2026-12-04 (53 entries). 1) start-failed is logged as error for queued review starts that were simply no longer needed ('already being reviewed', 'the agent is still working', 'has no worktree to review'): 9 of 9 errors were these. Log them as info, or not at all when nothing was lost. 2) Entries are logged twice: each running-app refusal appears twice a few ms apart (e.g. 12:09:48.147 and .151). Log once per refusal. 3) The running-app guard refuses a worker killing its own demo instance: 'pgrep -f "user-data-dir=/tmp/qd" | xargs -r kill' and 'kill <pid>' of the /tmp/fbp demo. Let a kill through when it targets only processes of a demo user-data-dir (not the installed app's), with tests. 4) job run refuses 'pnpm run package', the build docs/performance tells a worker to run for a demo instance; both workers then ran it in their own Bash, inside the 4G scope. Accept the project's package/build scripts. 5) job run refused './node_modules/.bin/vitest run <several folders>' and eslint over several folders 3 times in a row (insta-experiences pane 1:2, 11:22) while the heavy-run guard sends exactly those multi-folder runs to job run: make the two agree, one predicate shared by both (errors-rule-1).

<!-- comment 2026-12-04T13:11:51.647Z -->

6) A memory-kill entry does not say what was killed. Twice today (12-03 15:15 pane 2:4, 12-04 16:41 pane 2:1) the kernel killed a ~3.6G process named 'MainThread' (total-vm ~23G) while the agent survived; the entry only repeats the generic notice. Record the killed process's pid, name and command line (from the kernel line and /proc, or the scope's process list just before), and find out what 'MainThread' is (a vitest worker, the demo Electron instance, or something else), so the entry names it.

<!-- comment 2026-12-04T14:05:56.250Z -->

Overlap with #544 (Feedback triage): it changes docs/friction/README.md lines 40+ and src/shared/friction/friction-entry.ts; this card edits only the event list (lines 15-27) of that README and leaves friction-entry.ts alone, so no conflict expected. Findings for 6): MainThread is Node's main-thread name (every node process on this machine shows comm MainThread). The kernel's task table at both kills (12-03 15:15:37 pid 3752751 in agent-dashboard-terminal-5-w527.scope; 12-04 16:41:33 pid 2920985 in agent-dashboard-terminal-2-vrmg.scope) lists it right after `npm exec vitest` under the agent's zsh: the main process of an `npx vitest` run from the agent's own Bash (piped to head on 12-03), ~3.6G RSS at the 4G cap. For 5): the multi-folder vitest line already gets one answer from the guard and job run; the 11:22:47 refusal was its `&& eslint <one file>` tail. The disagreement left is eslint over several folders: light to the guard, refused by job run.

<!-- comment 2026-12-04T14:18:18.766Z -->

Pull request #547 opened: Friction log fixes from its first day: levels, duplicates, demo kills, package build, folder runs https://github.com/naeemba/dashboard/pull/547

<!-- comment 2026-12-04T14:43:26.015Z -->

Review loop converged (floor-addressed) in 2 rounds: 5 findings addressed, 0 rejected (commits eb230170, 11aa4330); main merged in (e2d4dc3a, docs/friction conflicts auto-resolved). CI green on the head commit. Ready to merge. One nit left open: review-flow.ts:524, compute startsBySweep(id) once for the refusal text and the needless mark.

<!-- comment 2026-12-04T14:44:19.577Z -->

Pull request #547 merged: Friction log fixes from its first day: levels, duplicates, demo kills, package build, folder runs https://github.com/naeemba/dashboard/pull/547
