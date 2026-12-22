---
id: f03b3a9f-2082-4dda-a4a4-0680fe2e491a
title: Warn when /pr-loop is missing or out of date, and refuse a review without it
column: Done
order: 16.44776119402985
priority: high
parent: null
branch: warn-when-pr-loop-is-missing-or-out-of-date
pullRequest: 324
createdAt: 2026-11-17T13:51:06.759Z
updatedAt: 2026-11-17T14:28:26.685Z
finishedAt: 2026-11-17T14:28:26.685Z
---

The review loop runs /pr-loop (GitHub) or /mr-loop (GitLab) (src/main/ship/review.ts:167), which come from a separate checkout, naeemba/claude-pr-loop, linked into ~/.claude/commands by its install.sh. Nothing checks it: a missing install sends a review worker into a command that does not exist, and an out-of-date one runs old behaviour silently.
Do:
1. Missing: when a review would start, refuse it with the reason and the install line (git clone naeemba/claude-pr-loop && ./install.sh) if ~/.claude/commands/<pr|mr>-loop.md is not there. Export the predicate from where the refusal is decided (errors-rule-1).
2. Out of date: on app start and on each review start, show the app's notice when (a) the linked checkout is behind its origin default branch (fetch at most once a day), or (b) the copied workflow file ~/.claude/workflows/*.js differs from the checkout's (install.sh copies it, so a git pull alone leaves it stale), or (c) a command link is dangling. The notice says what to run.
3. Test the decision module. Docs in docs/ship.
Do not bundle the commands into the app: the repo is used on its own too. Requested by the user 2026-11-17.

<!-- comment 2026-11-17T14:02:27.005Z -->

Pull request #324 opened: Refuse a review without /pr-loop, and warn when it is out of date https://github.com/naeemba/dashboard/pull/324

<!-- comment 2026-11-17T14:20:32.680Z -->

PR #324 converged, ready to merge. /pr-loop ran 2 rounds and ended floor-addressed: round 1 fixed 6 findings (41043abd), round 2's final fix took a low and a nit in review-loop-install.ts (fc84ae50), with no re-review after it. Nothing blocked on a person, no conflict with main. CI: 3/3 checks passed on fc84ae50.

<!-- comment 2026-11-17T14:27:11.455Z -->

Merged main (#323) into PR #324: one conflict in docs/ship/README.md, both paragraphs kept with main's CI-wait wording; no decision id clash (#323 added none, ship-decision-4 stays). Checks pass, CI 5/5 green on 76d61fdd. Ready to merge.

<!-- comment 2026-11-17T14:28:26.658Z -->

Pull request #324 merged: Refuse a review without /pr-loop, and warn when it is out of date https://github.com/naeemba/dashboard/pull/324
