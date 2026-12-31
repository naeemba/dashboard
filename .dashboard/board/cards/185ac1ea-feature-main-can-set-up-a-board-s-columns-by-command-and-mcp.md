---
id: 185ac1ea-0e81-4da5-85d2-5a2538d85007
title: "[Feature] Main can set up a board's columns by command and MCP tool"
column: Ship
order: 3
priority: medium
milestone: v3/column workflows
parent: null
branch: feature-main-can-set-up-a-board-s-columns-b
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-30T13:48:36.239Z
updatedAt: 2026-12-31T09:05:59.347Z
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
