---
id: 0d52e74a-1c8d-4d1e-bebb-03d1be048193
title: "Heavy-run guard: a run over a few named paths is targeted, a literal variable is read, and the refusal prints the form that passes"
column: Done
order: 16.80597014925373
priority: high
parent: null
branch: heavy-run-guard-a-run-over-a-few-named-path
pullRequest: 583
createdAt: 2026-12-07T13:42:02.255Z
updatedAt: 2026-12-07T14:58:41.566Z
finishedAt: 2026-12-07T14:58:41.566Z
---

32 heavy-run refusals in the window; about 25 held no whole suite, only vitest or eslint over 2+ named folders or files. `npx vitest run lib/payees lib/balance 2>&1 | tail -4` got "Nothing on this line ran… A whole test suite, build, typecheck or lint runs in the app's job queue". 16 had an edit on the same line (python heredoc, sed -i, prettier --write), which was lost too. 0 of 10 ledger refusals led to job run: the agent ran the same tests as two or three parallel calls, which is more load than the one refused. Pane 3:1 sent the same shape four times in an hour.

Also: a variable holding one literal test file is refused as a loop. `T=src/…/AllReviewsDialog.racecheck.test.tsx && python3 … && vitest run $T` got "xargs or a loop's variable hands a test runner or script files no line names"; the agent rewrote a 60-line heredoc.

Wanted:
- A run naming a small number of explicit paths (decide the number; none of them the root or the source root) is a targeted run, whatever mix of files and folders.
- A plain NAME=literal assignment on the same line is substituted before judging; `$(…)` stays refused.
- The refusal leads with what tripped it ("two folders count as a whole run") and prints the passing form for this line: the targeted part to run here, the heavy part to queue, with the variable substituted rather than '<command>'.
- Decide whether an edit chained before a refused check can be let run with only the check refused; if not, say in the first sentence that the edit did not run.
- The rule text every session and subagent is given says the same thing.
Tests for each case, from the friction log's own lines.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T13:59:40.095Z -->

Pull request #583 opened: Heavy-run guard: a few named paths are targeted, a literal variable is read, the refusal names what tripped it https://github.com/naeemba/dashboard/pull/583

<!-- comment 2026-12-07T14:57:40.504Z -->

Converged, ready to merge. The review loop ran 5 rounds and addressed 13 findings, rejecting none; all four fix rounds tightened how the refusal splits the line and prints the form that passes. CI first failed only the new README check; README.md now has a line for it (dc61a04c), and every check passes on dc61a04c.

<!-- comment 2026-12-07T14:58:41.520Z -->

Pull request #583 merged: Heavy-run guard: a few named paths are targeted, a literal variable is read, the refusal names what tripped it https://github.com/naeemba/dashboard/pull/583
