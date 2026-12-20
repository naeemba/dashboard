---
id: 907c6725-9a6c-455e-8812-b95f96e8d208
title: Heavy-run guard reads wrappers through the shared reader; backslash and quoted verbs
column: Done
order: 459
priority: low
parent: null
branch: heavy-run-guard-reads-wrappers-through-the
pullRequest: 542
createdAt: 2026-12-04T11:40:30.925Z
updatedAt: 2026-12-04T14:01:18.853Z
finishedAt: 2026-12-04T14:01:18.853Z
---

Follow-up from PR #536 (card 70d7549a). 1) heavy-runs.ts still reads wrapper flags its own way, so 'stdbuf -o L pnpm test' and 'timeout -s KILL 60 pnpm test' (and 'timeout … xargs npx vitest run') run in the shell instead of the job queue; move it onto the shared nested-command reader while keeping the quoting of the line the guard hands back. 2) 'rm ~/.cl\aude/settings.json' gets past the shared-tooling guard (backslash escape in a path) without breaking Windows C:\ paths. 3) '"rm" ~/.claude/x' gets past because the verb is matched as raw text (GitHub issue #537).

<!-- comment 2026-12-04T13:01:09.282Z -->

Folded in from three cards filed by workers (now cancelled), all shell-guard gaps in the same reader: (a) 8f75553b: a quote in the middle of a word hides the path — touch "$HOME"/.claude/x goes through; (b) 7ac131f5: mv's joined -t/--target-directory folder — mv a --target-directory=$HOME/.claude goes through; (c) 6fce8127: a quoted verb reads as no verb — "rm" ~/.claude/x and "claude" get through. Fix all of them plus the items above in one PR, a test per exact command.

<!-- comment 2026-12-04T13:15:17.962Z -->

Pull request #542 opened: Guards read wrappers, quoted verbs and backslash escapes through one reader https://github.com/naeemba/dashboard/pull/542

<!-- comment 2026-12-04T14:00:21.550Z -->

Review loop converged in 5 rounds, 9 findings fixed (commits cb21a266 33627fc6 6a9b201f b99b8205), 1 rejected as out of scope (hook-answer.ts:124, main has it too). CI green on the head commit; ready to merge. Two gaps from automated security review are still open in hook-answer.ts. (1) Word starts are read with /\s/, but bash splits only on space, tab and newline: a form feed before # lets the guard read the rest of the line as a comment while bash runs it. (2) $'...' quoting is not recognised. Worth a follow-up card.

<!-- comment 2026-12-04T14:01:18.827Z -->

Pull request #542 merged: Guards read wrappers, quoted verbs and backslash escapes through one reader https://github.com/naeemba/dashboard/pull/542
