---
id: 74412511-5e09-4e79-9985-4bc1b9d76f82
title: One flag reader for --name=value across pane, pr and board --project
column: Done
order: 16.671641791044777
priority: high
parent: null
branch: one-flag-reader-for-name-value-across-pane
pullRequest: 476
createdAt: 2026-11-28T21:35:10.774Z
updatedAt: 2026-11-29T03:05:35.308Z
finishedAt: 2026-11-29T03:05:35.308Z
---

Whole-app review 2026-11-29.
This merges two findings on the same root cause.
Problem: flags.ts:1-6 accepts `--name value` and `--name=value` 'because an agent writing the command will use either'. board-cli, project-cli, budget-cli, browser-cli and the board actions use readFlagList. These match exact words instead: parseRunWords (session-cli.ts:158-185: `--card`, `--in`, `--worktree`, `--screen`, `--terminal`; anything else goes to `prompt.push(word)`), parseStart (196-212: `--project`, `--first`, `--after`), claim (392-396: `rest[0] !== '--project'`), boardTarget (board-target.ts:19-25: `indexOf('--project')`), pr land `--keep`, ready `--undo`, comment `--body` (pull-request-cli.ts:61-72, pull-request-write-cli.ts:36-45). Also browser-cli.ts:101-110 flagsOf and action.ts:149-157 readFlags each write the same 'words before the first flag, then readFlagList' split. No decision in docs/command or docs/workers chooses exact matching.
What happens: `dashboard pane start "fix the login" --card=6392d997` is accepted, and the worker runs in the project's main checkout, beside main's agent, with the prompt 'fix the login --card=6392d997'. `board list --project=crm` is refused with 'no --project here; this command takes --all, --column'. `pr comment 12 --body=done` is refused although gh accepts it.
Root fix: add one helper to flags.ts that walks words in any position and returns the known flags (both spellings, using readFlagList's name/equals logic) plus the positional words, refusing an unknown `--word`. readFlagList, flagsOf and readFlags build on it (the last two become one caller). Use it in parseRunWords, parseStart, claim, boardTarget and pr land/ready/comment. readFlagList cannot be dropped in as is, because pane run/start take the prompt mixed in with flags (tests pass `['run','2:3','--card','x','do it']`). Accepted behaviour change: an unquoted prompt word starting with `--` is now refused instead of joining the prompt.
Deleted: the hand-rolled matching in each parser, and the duplicate split in flagsOf/readFlags.
Guard: a `--name=value` test in each parser now covered (pane run, start, claim, board --project, pr land/ready/comment), plus a test that an unknown `--word` in a pane prompt is refused. Update the CARD_FLAG_DOORS count in card-ids.test.ts.
Files: src/main/command/flags.ts, src/main/workers/session-cli.ts, src/main/command/pull-request-cli.ts, src/main/command/pull-request-write-cli.ts, src/main/board/board-target.ts, src/main/browser/browser-cli.ts, src/main/actions/action.ts, src/main/actions/card-ids.test.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T02:36:15.723Z -->

Main's note for the review: #476 now refuses an unknown --word in a pane prompt. Check that this only applies to separate argv words, never to the text of a quoted prompt that contains '--something', such as pane start "fix the --verbose flag" or a prompt whose first word is --. A brief must never be refused for mentioning a flag.

<!-- comment 2026-11-29T02:36:18.173Z -->

Pull request #476 opened: Read every typed flag as --name value or --name=value, through one reader https://github.com/naeemba/dashboard/pull/476

<!-- comment 2026-11-29T03:00:47.846Z -->

Review loop converged in 3 rounds, ready to merge. Fixes: 7f79b9b1 (a quoted prompt starting with dashes stays a prompt; pane claim takes its name after --project; readFlagMap shared by session, browser and board cli; guard counts _FLAG constants and case labels; command-decision-13), bc780667 (a mistyped flag name is refused; the not-a-flag refusal stays in flags.ts; FlagMap named). Main's note checked: a flag must be one argv word matching ^--[^\s=-]..., so a quoted prompt such as 'fix the --verbose flag', or one starting with '--', is never refused; only a separate unquoted --word is. No conflicts, none open, CI passed on the head commit. Step 1 printed: was ready.

<!-- comment 2026-11-29T03:05:35.241Z -->

Pull request #476 merged: Read every typed flag as --name value or --name=value, through one reader https://github.com/naeemba/dashboard/pull/476
