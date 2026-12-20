---
id: 2f9edc9a-ce5a-46f9-8c67-15054cafa1a6
title: "Small answers: the worktree refusal names the pane, board_show takes id, next-id is asked first"
column: Done
order: 523
priority: low
parent: null
branch: small-answers-the-worktree-refusal-names-th
pullRequest: 620
createdAt: 2026-12-07T13:44:09.716Z
updatedAt: 2026-12-09T10:45:22.912Z
finishedAt: 2026-12-09T10:45:22.912Z
---

- tech-news main, told "yes" to a one-line change on a worker's open pull request, tried the Edit itself in the worker's worktree and was refused; the refusal could name the pane on that worktree ("pane 4:2 is on that branch: pane send 4:2 …").
- `board_show {"id": …}` → "show needs a card id"; the schema wants ids. Accept id.
- Two parallel tech-news workers both wrote pipeline-decision-9; one asked `docs next-id` only after writing and had to renumber. The worker prompt and the docs rule /adopt-docs writes say to ask next-id before writing a rule or decision (adopt-docs-skill.ts changes in the same pull request, skills-decision-2).
- Browser tools are loaded piecemeal (14 ToolSearch calls in 6 sessions) despite the one-call instruction; see whether the instruction can be placed where it is read.

(The review-started notice bullet was done by #608, card 27aed92e.)

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-09T10:32:22.635Z -->

Pull request #620 opened: Small answers: worktree refusal names the agent, board_show takes id, next-id asked first, browser query where it is read https://github.com/naeemba/dashboard/pull/620

<!-- comment 2026-12-09T10:43:52.578Z -->

Review loop converged (floor-addressed, 1 round), ready to merge. Fixed: idle-holder refusal wording plus a done-case test (5ae0f3fd), a test assertion that could not fail (4fd10353), and the server instructions now reuse LOAD_BROWSER_TOOLS (807c239e). Rejected one nit: worktrees are listed twice on a refused edit, which is not worth a second return shape. CI is green on the head commit.

<!-- comment 2026-12-09T10:45:22.874Z -->

Pull request #620 merged: Small answers: worktree refusal names the agent, board_show takes id, next-id asked first, browser query where it is read https://github.com/naeemba/dashboard/pull/620
