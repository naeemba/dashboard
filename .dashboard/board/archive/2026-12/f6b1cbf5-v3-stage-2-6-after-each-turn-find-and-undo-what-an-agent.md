---
id: f6b1cbf5-e813-4c1d-80ba-50913c5f0cea
title: "v3 stage 2.6: after each turn, find and undo what an agent changed that would run outside the sandbox"
column: Done
order: 769
priority: high
milestone: v3
parent: null
branch: v3-stage-2-6-after-each-turn-find-and-undo
pullRequest: 767
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-25T01:16:40.842Z
updatedAt: 2026-12-25T08:41:25.560Z
finishedAt: 2026-12-25T08:41:02.440Z
---

Goal: after each turn the app finds what an agent changed that would run outside the sandbox. Needed before agents run in the sandbox by default.

Read first: rules 1 and 7 and the open points in docs/research/v3-trial.md, Known gaps in docs/sandbox/README.md.

- A settings file that is a link (many people link ~/.claude/settings.json into a dotfiles folder) and was swapped: put the link back, keep the agent's file aside, and tell the person. Never write through a link.
- The project's hook files changed: show the difference, once. Read from the disk, not through git, as rule 1 says. The switch for this notice can turn it off.
- A repository the agent made that is a submodule entry, and a new link in the writable parts of .git: warn, and remove a planted link only when it is surely not the person's.
- What was last shown is kept in the records. The checks run at the start and end of a turn, and when background work ends. They take no noticeable time: measure on this repository.
- No question to the person anywhere here, only notices.

Tests: each case in a throwaway repository, and that an ordinary turn shows nothing.

Working rules: main is v3 now; do not touch the 2.x branch. The person is asleep, so pick where there is a sensible answer and list the picks in the pull request. Stop only if the card turns out wrong. Docs in the same pull request. Test only in throwaway repositories with local bare remotes and a separate copy of the app with its own folders; never push to a real remote. Never more than one vitest run at a time, and subagents run no tests. The disk has about 5 GB free: clean up.

<!-- comment 2026-12-25T04:42:57.650Z -->

Pull request #767 opened: v3: after each turn, find and undo what an agent changed that runs outside the sandbox https://github.com/naeemba/dashboard/pull/767

<!-- comment 2026-12-25T04:54:33.504Z -->

Pull request #767 opened: v3: after each turn, find and undo what an agent changed that runs outside the sandbox https://github.com/naeemba/dashboard/pull/767

<!-- comment 2026-12-25T06:20:32.202Z -->

Review loop on #767 ended at its 6-round limit, not converged: 47 findings fixed, 0 rejected, CI green on 3f2fc18d2. Round 6's fixes had only the final check, no full re-review. Three narrow gaps are open, read in the code and not reproduced, listed on the pull request: a hook changed again after last-shown.json could not be written, a closed hooks folder in a new worktree, and a later change behind a settings link that a commit replaced. The user decides whether to merge with them.

<!-- comment 2026-12-25T06:21:28.458Z -->

Not merged at the round limit. The worker fixes the three open gaps in #767, each with a test that shows it first, then one re-review of everything after eb650ffb5. The person is asked before landing: a tracked settings link that a commit replaced is now reported and left, where the card said to put it back.

<!-- comment 2026-12-25T06:45:41.408Z -->

The three gaps in #767 were real, each shown by a failing test first. Two are closed; the settings link one is closed for ordinary files and folders in the project. The re-review after eb650ffb5 found 13 things (3 medium, 6 low, 4 nit): 10 fixed, 3 threads open for a decision, all about what a replaced settings link leads to. CI is green on b1c14ce60, after two Windows runs timed out in tests the pull request does not touch. Not merged.

<!-- comment 2026-12-25T06:46:31.703Z -->

The three gaps are fixed on b1c14ce60, CI green. Later changes behind a replaced settings link stay partly open and have their own Backlog card. Waiting for the person's answer on leaving a committed link replacement in place before landing.

<!-- comment 2026-12-25T07:36:38.892Z -->

Main is merged into #767 after #768, with an agent's last look now after the door has put closed files back, and a test for that order. Two more small gaps behind a replaced settings link are fixed. CI is green on the head commit. Not merged: three review threads wait for the person's decision.

<!-- comment 2026-12-25T08:40:20.677Z -->

The person decided: a settings link that a commit replaced is left as it is and told, not put back. #767 is landing.

<!-- comment 2026-12-25T08:41:02.119Z -->

Pull request #767 merged: v3: after each turn, find and undo what an agent changed that runs outside the sandbox https://github.com/naeemba/dashboard/pull/767

<!-- comment 2026-12-25T08:41:25.438Z -->

Pull request #767 merged: v3: after each turn, find and undo what an agent changed that runs outside the sandbox https://github.com/naeemba/dashboard/pull/767
