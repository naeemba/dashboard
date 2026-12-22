---
id: 100c319f-7186-4a93-a0ac-d9c9cdbe1940
title: "start-task: one skill starts any ticket by proving it, planning it and only then building it"
column: Done
order: 16.91044776119403
priority: high
parent: null
branch: start-task-one-skill-starts-any-ticket-by-p
pullRequest: 646
createdAt: 2026-12-17T13:25:27.746Z
updatedAt: 2026-12-18T12:25:45.645Z
finishedAt: 2026-12-18T12:25:45.645Z
---

The user wants a command to start a new task from any ticket: a Jira key, a Notion link, a GitHub/GitLab issue, a board card id, or pasted text. Agreed design (2026-12-17):

## Where
A new skill `start-task`, shipped by the dashboard and installed into ~/.claude/skills the way work-card and dashboard-browser are (src/main/skills/, install-skills.ts). It must work in any repository, in or out of a dashboard pane, and on other people's dashboard installs. No hard dependency on any tracker: it fetches the ticket with whatever the session has (an Atlassian/Jira or Notion connector, `gh`, `glab`, `board show`), else asks for the text.

work-card keeps its board, worktree, in-flight and pane steps but takes its analysis from start-task's method: one source of truth, no second copy that drifts. Read the writing-for-agents skill before writing either.

## The method: each question ends in an artifact, not an answer
Phase 1, analysis, ends in a written plan:
- Read the whole ticket (description, comments, subtasks, linked items) and restate what it asks.
- Valid? For a bug: reproduce it, with a failing test (red) where the repo can test it, before any fix. If it can't be shown, stop and report; do not implement.
- Bug cause: the line it goes wrong at, and the commit that introduced it (`git log -S`).
- Bug elsewhere: list every caller and sibling of the faulty function. Same root: fix once in the shared function. A separate bug: a follow-up ticket, not more scope in this PR.
- Feature: a table of each spec item and the file plus test that covers it; it goes in the PR description.
- Reuse: name the existing helpers/utils searched for and the ones used.
- Approach: two candidate approaches and why the chosen one wins (replaces "is this the best/cleanest" questions, which agents always answer yes).
- Refactor: a refactor the change needs goes first, as its own commit (make the change easy, then the easy change), never as cleanup after.

Gate: run by hand, stop after the plan for the person's go. Run in a dashboard pane (a main to report to), go on unless the task is invalid or unclear, then stop and report to main.

Phase 2: implement per the plan, small commits, PR with a complete description (what, why, the spec table or the bug's cause, how it was tested). Commit and PR style itself lives in the user's global rules (dotfiles rules/git.md, done separately), not repeated here.

## Also
- Docs for the skills feature, and the help/README where skills are listed.
- Tests like the other skills' (a *-skill.test.ts).
- The user reviews this PR personally: open it, run the review loop as usual, but do NOT merge.

<!-- comment 2026-12-17T13:33:45.627Z -->

Pull request #646 opened: start-task: one skill starts any ticket by proving it, planning it, then building it https://github.com/naeemba/dashboard/pull/646

<!-- comment 2026-12-17T13:54:46.760Z -->

Review loop converged in 2 rounds: 6 findings fixed in 948cf169 (report line kept out of ticket text, push + GitLab MR before pr create, docs for hand-typed /work-card, red-test wording, shared PULL_REQUEST_CREATE, rewrap), none rejected. Follow-up c41b1f84: the method cites the commit that introduced a bug only when the history shows it, to match the global git rules. CI green on c41b1f84. Converged, ready to merge — the user merges.

<!-- comment 2026-12-18T10:56:58.408Z -->

2026-12-18, the user reviewed #646 and changed the design: one skill, not two. /work-card and /start-task both start a task; even with TICKET_METHOD shared, the rest (find code, in-flight check, build, commits, checks, PR, report) is two copies that drift (PULL_REQUEST_CREATE already had to be extracted). New design: a single /start-task <ticket> that takes a board card id, Jira key, Notion link, GitHub/GitLab issue or pasted text. The app starts card workers with /start-task <card id>; everything only a dispatched worker needs (worktree already made, base branch/remote, version bump, review-loop flag, in-flight list, report-to-main line) comes from the app's prompt, not branches in the skill. /work-card is removed (and uninstalled from ~/.claude/skills by the app). skills-decision-4 is rewritten to record this.

<!-- comment 2026-12-18T11:10:38.048Z -->

2026-12-18 rework per the user's review pushed in 8e372086: one /start-task skill; workPrompt (ship/work-prompt.ts) carries the worker-only facts as prose; work-card-skill.ts and ticket-method.ts deleted; installer removes the app-written ~/.claude/skills/work-card; skills-decision-4 rewritten. PR description updated. Not merging: the user reviews.

<!-- comment 2026-12-18T12:00:29.412Z -->

2026-12-18 review loop on the rework (8e372086) stopped short: round 1 fixed 5 findings in b766805c (base branch kept the remote prefix from symbolic-ref; type-check steps go through the job queue; defines a Dashboard session; accepts the 8-char card id; workPrompt pointer named the wrong file), none rejected. Round 2's re-review hit the weekly usage limit, so b766805c is not re-reviewed and no final check ran. No conflicts. PR still a draft, CI not waited on. Open: rerun the loop after the limit resets. Not merging: the user reviews.

<!-- comment 2026-12-18T12:08:02.417Z -->

2026-12-18 review loop resumed and converged (floor-addressed, 2 rounds): round 1 fixed 5 in b766805c; round 2 fixed 2 nits (card-id bullet wrap daec15a0, docs remote-fallback summary 2d743473); final check accepted both, none rejected. No conflicts. PR is a draft, so CI was not waited on. Converged, ready to merge — the user reviews and merges.

<!-- comment 2026-12-18T12:25:45.604Z -->

Pull request #646 merged: Start every ticket, shipped cards included, with one /start-task https://github.com/naeemba/dashboard/pull/646
