---
id: 6d247ce1-dd5b-4b4b-bec3-8e7b3b7e0775
title: "v3 stage 2.2: start any program in the sandbox, with a switch for every limit"
column: Done
order: 763
priority: high
milestone: v3
parent: null
branch: v3-stage-2-2-start-any-program-in-the-sandb
pullRequest: 761
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-24T22:59:13.905Z
updatedAt: 2026-12-25T01:24:47.333Z
finishedAt: 2026-12-25T01:16:57.742Z
---

Goal: one function that starts any program inside the sandbox, from a plain description of what it may do. Linux now; the Mac goes through the same function and is marked untested.

- sandbox-runtime behind one module of ours, at a pinned version, so it can be replaced. A new dependency, already picked in the plan.
- Input: the role (worker, main, manager), the project, the worktree, the recipe's folders and files, and the switches. Output: the lists of paths and hosts, as a pure function with tests, then the start.
- Every limit is a switch, with the first values of the table in v3-plan.md under Protection: servers on this machine, /tmp, submodule commits, pushing and internet start open; agent settings and git's hooks and settings closed; keys hidden; Docker asked for once per project; and the whole sandbox can be off. This card takes the switches as input. The settings rows and the questions to the person come later.
- The paths follow 'Settings that worked' in the trial, right column, with what was decided since: the person's own ~/.claude and own pnpm store. Closed paths are made before the start and cleaned up after, as rule 2 says.
- Servers on this machine is the open problem. The library refuses them by design. Make both directions work: an agent reaches a server of the person's, and the person's browser reaches a server the agent started. Try the library's allowed list with a forwarded port first, then the machine's own network through bubblewrap. Say which won and what it costs. If neither is good, report with the evidence and leave that switch closed.
- Test an install with the person's kind of pnpm store: a store in a temporary folder with links into a second project, never the real one.
- When the sandbox cannot start (a Linux that forbids it, Windows, a missing tool), the answer says so and why, so the app can mark the agent 'not protected'. It never quietly runs without it.
- Left out: handing git updates and pushes to the app, the hooks check and the checks after a turn. List them in the docs as what comes next.

Tests: the path lists as pure functions; and real runs of small commands in throwaway repositories for each switch, both ways, skipped with a clear line where bubblewrap is missing. Keep them quick.

Read first: docs/research/v3-plan.md, docs/research/v3-trial.md, and parts 2, 4, 5 and 10 of docs/research/v3-plan-details.md. main is v3 now; do not touch the 2.x branch. The trial code and its recorded results are in ~/.cache/v3-trial (tool/ and evidence/): a throwaway to learn from, not to copy whole. It may hold private paths: nothing from it goes into the repository unread.

Working rules: the person is asleep, so do not stop for a question that has a sensible answer: pick, and list the pick in the pull request. Stop only if the card turns out wrong. Core reads abilities, never an agent name: names live in recipes and connection modules only. The code is not wired to the app yet; the runner card does that. So export only what the tests use now, and import nothing from Electron. Docs go in a new feature folder in the same pull request. Never test against the real userData, ~/.dashboard or ~/.claude settings, and never push to a real remote.

<!-- comment 2026-12-24T23:48:51.649Z -->

Pull request #761 opened: Start any program in the sandbox, with a switch for every limit https://github.com/naeemba/dashboard/pull/761

<!-- comment 2026-12-24T23:49:10.638Z -->

Main's picks on #761. Copies instead of links (sandbox-decision-3): accepted, because links cannot cross mounts, but only for what an agent installs itself. The person chose normal links and no extra disk, so the app installs a worktree's packages outside the sandbox, as it does today; the docs should say this. Settings files that are links (dotfiles): the checks after each turn find and restore a swapped link; that is a later card, and must be there before agents run in the sandbox by default.

<!-- comment 2026-12-24T23:50:34.849Z -->

Pull request #761 opened: Start any program in the sandbox, with a switch for every limit https://github.com/naeemba/dashboard/pull/761

<!-- comment 2026-12-25T01:15:32.707Z -->

Converged, ready to merge: #761 at bc25a31a2, CI green. 4 review rounds, 26 findings fixed, 0 rejected. After the loop, and read by no review round: '..' in a link's target (a9c5793e4), an empty TMPDIR (99b4fd1e0), and the merge of main (one conflict, bypasses.test.ts). The runner card has to check, before it starts an agent: that main's .git still leads to the project's own git folder, that a worker's folder is still the worktree the app made, and links another project's agent could have made. Listed in docs/sandbox/README.md. A later card is needed before the sandbox is on by default: find and put back a swapped settings link after each turn.

<!-- comment 2026-12-25T01:16:57.594Z -->

Pull request #761 merged: Start any program in the sandbox, with a switch for every limit https://github.com/naeemba/dashboard/pull/761

<!-- comment 2026-12-25T01:24:47.260Z -->

Pull request #761 merged: Start any program in the sandbox, with a switch for every limit https://github.com/naeemba/dashboard/pull/761
