---
id: 51ff5acc-9c66-4cb5-8a39-38ec61fe4c0d
title: "v3 stage 2.4: the runner, a process that keeps sandboxed agents working while the app is closed"
column: Done
order: 767
priority: high
milestone: v3
parent: null
branch: v3-stage-2-4-the-runner-a-process-that-keep
pullRequest: 764
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-24T23:49:02.315Z
updatedAt: 2026-12-25T04:36:11.807Z
finishedAt: 2026-12-25T04:23:55.979Z
---

Goal: a real agent runs inside the sandbox, over ACP, in a process that outlives the window. It joins stage 2.1 (the connection, docs/agents) and 2.2 (the sandbox, docs/sandbox). Both must be in main: if 2.1 is not yet, merge its branch in and say so in the pull request.

Read first: the runner in part 2, and parts 4 and 5, of docs/research/v3-plan-details.md; docs/agents and docs/sandbox. main is v3 now; do not touch the 2.x branch.

- One runner process per app build, started by the app, never at login. It holds the agents, their sandboxes and the answers given while the app is away. Look at the existing pane host first: it already outlives the app, and its socket, versions and replacement of an older build are solved there. Reuse them; do not write them twice.
- Each session's events go to a plain append-only file (the spool) with a version number, before they are passed on. The app copies them into the records and marks how far it got. A crash of either side loses nothing and repeats nothing.
- Quit: 'let N running finish' or 'stop everything'. With finish, each turn ends, then the runner exits. Time limit two hours after the quit.
- Runner dies: agents end with it, the session is marked interrupted and can be resumed.
- Permission levels of part 4: ask me, go ahead inside the sandbox, read only.
- Every agent starts in the sandbox with the switches' first values. Where the sandbox cannot start, the session is marked 'not protected' and says why.
- Packages: the app installs a new worktree's packages outside the sandbox, as today, so they are linked to the person's store as usual. Only what an agent installs itself is copied (sandbox-decision-3).
- Do not reach the screens yet: a hidden development command that starts a session, sends a prompt and prints the shared messages is enough to try it. Today's Claude connection stays as it is.

Left out, with cards of their own later: pushing through the app, the checks after a turn (hooks, swapped links to settings files, git links), profiles and the session screen.

Tests with the scripted stand-in agent, real processes: the app goes away and comes back during a turn, a killed runner, a killed agent, a half-written spool line, two builds. One real run with Claude in a throwaway folder.

Working rules: the person is asleep, so pick where there is a sensible answer and list the picks in the pull request. Stop only if the card turns out wrong. Docs in the same pull request. Test only in a separate copy of the app with its own folders. Never more than one vitest run at a time, and subagents run no tests: a worker was killed for memory that way tonight. The disk has about 5 GB free: clean up what your tests make.

<!-- comment 2026-12-25T01:16:29.092Z -->

From the review of the sandbox (#761), for the runner, before each start: 1) main's .git still leads to the project's own git folder; otherwise main could point it at another project, and the next start could delete that project's unpushed branches. 2) a worker's folder is still the worktree the app made. 3) no link planted by another project's agent is on the way. See Known gaps in docs/sandbox/README.md.

<!-- comment 2026-12-25T01:58:54.692Z -->

Pull request #764 opened: Agents run in the sandbox, in a process that outlives the window https://github.com/naeemba/dashboard/pull/764

<!-- comment 2026-12-25T02:05:04.857Z -->

Pull request #764 opened: Agents run in the sandbox, in a process that outlives the window https://github.com/naeemba/dashboard/pull/764

<!-- comment 2026-12-25T03:16:29.724Z -->

#765 (profiles) is landing first, so this pull request connects the hidden 'dashboard agent' command to profiles: a start asks which profile applies and uses its agent, model, level and switches. See agents-decision-7 to 9.

<!-- comment 2026-12-25T03:59:11.288Z -->

Converged, ready to merge: the review loop ran 5 rounds, 26 findings fixed, none open. Then main (#763, #765) was merged in, the runner's layout step follows the messages' step, 'dashboard agent start' uses the profile the rules give, and an unknown session id no longer reads or deletes a file outside the spool. CI is green on e3669d560. The commits after the loop (369d3e567, 6f262b412, 09e64b108, e3669d560) were not read by it, and the profile start has only run with the stand-in agent, not a real Claude.

<!-- comment 2026-12-25T04:18:02.179Z -->

CI green on 47f589d24. A fresh bug review of the commits after the loop found two low issues, both fixed. The packaged app's runner crashed as it loaded, so no agent could start; fixed in b8304640d, and the tests now build it as the packager does. Start on a profile, quit with 'let it finish', reopen and resume works in a separate packaged copy with the stand-in agent. Still open: the same run with a real Claude, which needs the person to put a sign-in in the copy.

<!-- comment 2026-12-25T04:18:36.342Z -->

Still to do with the person present: one real Claude start through a profile, with quit, reopen and resume. It passed with the stand-in agent only; the earlier real run was before profiles. Not with a copied sign-in.

<!-- comment 2026-12-25T04:23:55.838Z -->

Pull request #764 merged: Agents run in the sandbox, in a process that outlives the window https://github.com/naeemba/dashboard/pull/764

<!-- comment 2026-12-25T04:36:11.715Z -->

Pull request #764 merged: Agents run in the sandbox, in a process that outlives the window https://github.com/naeemba/dashboard/pull/764
