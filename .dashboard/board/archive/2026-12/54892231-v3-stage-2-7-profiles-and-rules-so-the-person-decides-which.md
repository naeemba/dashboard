---
id: 54892231-22b9-4dc2-a703-eef8e188c351
title: "v3 stage 2.7: profiles and rules, so the person decides which agent does what"
column: Done
order: 766
priority: high
milestone: v3
parent: null
branch: v3-stage-2-7-profiles-and-rules-so-the-pers
pullRequest: 765
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T01:58:54.209Z
updatedAt: 2026-12-25T03:20:51.203Z
finishedAt: 2026-12-25T03:16:56.729Z
---

Goal: the person says which agent does what, and the app can answer 'which agent, model and level for this start'. Rules and settings only; the screens for it are shaped with the person later.

Read first: 'Profiles and rules' and 'What an agent can do' in part 4 of docs/research/v3-plan-details.md, docs/agents, docs/settings. main is v3 now; do not touch the 2.x branch.

- A profile: name, agent (a recipe's id), model, effort, permission level, sandbox switches that differ, and a second choice.
- A rule gives a purpose a profile. Known purposes: main, manager, worker; any other name is the person's own. The nearest wins: the dispatch, the card, the workflow step (a place for it, nothing built), the project, the person's default.
- Kept in settings.json and in the project's entry of projects.yaml, read live as the workers' settings are. Mistakes are named and cost only that profile.
- What an agent cannot do is told before the start: a level it cannot hold, a model it does not have. Read from abilities, never from an agent's name.
- The second choice is used when the first cannot start or its account is at its limit. A running conversation never changes agent.
- With no profile at all: one is made from the first agent that is found and signed in, and every purpose uses it. A machine without Claude must work.
- Commands: 'dashboard profile list' and 'dashboard profile which <purpose>' that say what a start would use, and why. Today's workers.model and workers.effort settings go on working for today's Claude connection.
- Nothing starts through it yet, except the hidden 'dashboard agent' command of stage 2.4 once that is in main (#764, in review).

Tests: the order of the rules, a broken profile, no Claude on the machine, the second choice.

Working rules: the person is asleep, so pick where there is a sensible answer and list the picks in the pull request. Stop only if the card turns out wrong. Docs in the same pull request. Test only in a separate copy of the app with its own folders. Never more than one vitest run at a time, and subagents run no tests. The disk has about 5 GB free: clean up.

<!-- comment 2026-12-25T02:19:58.454Z -->

Pull request #765 opened: Profiles and rules, so the person decides which agent does what https://github.com/naeemba/dashboard/pull/765

<!-- comment 2026-12-25T02:19:55.104Z -->

Pull request #765 opened: Profiles and rules, so the person decides which agent does what https://github.com/naeemba/dashboard/pull/765

<!-- comment 2026-12-25T02:20:24.989Z -->

Main's pick: projects.yaml may only tighten the sandbox; loosening, for one project too, is in settings.json. An agent may write projects.yaml, and the plan says agents cannot change the switches. Whichever of #764 and #765 lands second wires the dashboard agent command to profiles.

<!-- comment 2026-12-25T02:54:38.797Z -->

Review loop on #765 converged (floor-addressed): 2 rounds, 14 findings fixed, 0 rejected, CI passed on 779f41781, no conflict with main. One thing still open against this card: main's pick that projects.yaml may only tighten the sandbox is not in the branch. readChoices in src/main/agents/profiles/profile.ts reads a project's switches the same way as settings.json's, so a project profile there can open the sandbox, and docs/agents/README.md still lists this as an open question. No start uses profiles yet, so nothing is exposed today; it has to be done before one does. The review loop did not raise it.

<!-- comment 2026-12-25T03:15:58.558Z -->

Ready to merge: #765 now holds projects.yaml to main's pick, CI green on 2ad5c7db6. A project profile there keeps the person's value wherever its sandbox switch or level is looser, and profile list and profile which name it (agents-decision-9). The person loosens one project in settings.json, under projects and its folder. A fresh reader of the commit found no looser value that gets past the hold; what it did find was fixed (a mistake list missed, a worktree listed as its own project, terminal codes in names), and so was a forged .git file claiming a loosened project. Left, both noted in the docs and not tried: with a site list and local servers closed, a listed name may reach a container network made after the start (older sandbox code); on a Mac a project written in another letter case may miss its settings.json entry.

<!-- comment 2026-12-25T03:16:56.520Z -->

Pull request #765 merged: Profiles and rules, so the person decides which agent does what https://github.com/naeemba/dashboard/pull/765

<!-- comment 2026-12-25T03:20:51.109Z -->

Pull request #765 merged: Profiles and rules, so the person decides which agent does what https://github.com/naeemba/dashboard/pull/765
