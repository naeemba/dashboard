---
id: 7ac131f5-7b95-47d5-8ce4-ccbe30c298e5
title: "Shell guards: read mv's joined -t/--target-directory folder (mv a --target-directory=$HOME/.claude goes through)"
column: Cancelled
order: 40
priority: medium
parent: null
createdAt: 2026-12-04T10:41:16.699Z
updatedAt: 2026-12-04T13:01:23.766Z
finishedAt: 2026-12-04T13:01:23.766Z
---

**[medium]** [out-of-scope] `mv` has the same `-t`/`--target-directory` flag as `cp`, `install` and `ln`, but it sits in `CHANGES_EACH`, which reads only non-flag operands, so its joined target folder is never read: `mv a --target-directory=$HOME/.claude`, `mv a --target-directory="$HOME/.claude"` and `mv -t~/.claude a` all answer `false` from `writesSharedTooling` (checked against this branch; the spaced `mv -t ~/.claude a` is caught only because the folder is a bare operand). A worker running `mv draft.md --target-directory=$HOME/.claude/rules` moves a file into the shared tooling with no refusal, and the board guard reads the same `shellWrites`.

The fix is to read `mv`'s target folder through the same `-t` handling `copiedInto` already has (its operands are still all written too, since `mv` also removes its sources). Pre-existing and not made worse here, so it goes to the follow-up issue.

Issue: https://github.com/naeemba/dashboard/issues/534
Review: https://github.com/naeemba/dashboard/pull/533#discussion_r4798698356
