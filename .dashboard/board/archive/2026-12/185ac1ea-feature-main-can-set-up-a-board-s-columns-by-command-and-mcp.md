---
id: 185ac1ea-0e81-4da5-85d2-5a2538d85007
title: "[Feature] Main can set up a board's columns by command and MCP tool"
column: Done
order: 849
priority: medium
milestone: v3/column workflows
parent: null
branch: feature-main-can-set-up-a-board-s-columns-b
pullRequest: 871
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-30T13:48:36.239Z
updatedAt: 2026-12-31T10:19:03.317Z
finishedAt: 2026-12-31T10:19:03.317Z
---

- Who wants it, and why: the person wants to tell main "add /review-pull-request to the code-review column" and have it done. Today a column's instruction, its type and where pass and fail go can be set only in the form on the board (`O`).
- Useful before 0e63f5b8 (Ship, Review and pull requests do nothing until a column says so), which needs the boards set up.

## Done when

- One command, also a dashboard MCP tool, sets up a column. For example: `board column set "code-review" --instruction "/review-pull-request" --pass QA --fail Doing`
- It sets any field the form has.
- It adds a column that isn't there.
- `--project` works on another project's board.
- It checks and refuses what the form does.
- Only main may use it: a worker is refused (decided by the person).
- An instruction set this way is still shown to the person once before its first run. Saving in the form counts as having read it; this command must not.

## Where

- The form's fields, checks and refusals: `src/renderer/board/column-form.ts` (`withDraft`, `readBySaving`)
- Changes to the columns: `src/shared/board/column-changes.ts`
- Decisions: board-decision-24, board-decision-33 and board-decision-34 in `docs/board/decisions.md`

<!-- comment 2026-12-31T09:20:38.250Z -->

Built and opened as https://github.com/naeemba/dashboard/pull/871, which needs a human review.
- `board column set "<column>" --<field> <value>` and the MCP tool `board_column_set` set any field of the form, add a missing column, and take `--project`. Code: src/main/board/column-set.ts. The form and the command share their checks in src/shared/board/column-draft.ts.
- A worker is refused, by its pane or its sandbox role. The role check has no test. The command still runs in a terminal outside the app.
- An instruction set this way still waits for the person to read it before its first run (board-decision-38).
- A model name is not checked, as in the form.
- `pnpm check` passes: 9836 tests, 3 skipped, no type or lint errors. Not tried in the running app: it needs a rebuild and restart first.

<!-- comment 2026-12-31T09:20:43.099Z -->

Ship passed: Main can set up a board's columns with `board column set` or the MCP tool board_column_set. PR #871 is open with all local checks passing, and needs a human review.

<!-- comment 2026-12-31T09:21:38.555Z -->

Pull request #871 opened: [Feature] Main can set up a board's columns by command and MCP tool https://github.com/naeemba/dashboard/pull/871

<!-- comment 2026-12-31T10:04:51.857Z -->

Review loop converged on #871 (floor-addressed, 2 rounds): 11 findings addressed, 0 rejected, no thread left open, no conflict with main. Head is 984ce3b9c. One behaviour change: board column set now also says when a change breaks another column (4d2ef4f19). Still open: the pull request is a draft, so CI was not waited on; mark it ready and let CI pass before merging.

<!-- comment 2026-12-31T10:19:03.317Z -->

Pull request #871 merged: [Feature] Main can set up a board's columns by command and MCP tool https://github.com/naeemba/dashboard/pull/871
