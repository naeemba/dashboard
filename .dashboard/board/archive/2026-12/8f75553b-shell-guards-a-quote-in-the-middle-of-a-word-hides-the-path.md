---
id: 8f75553b-d6f8-4d31-8531-ee2a9290897b
title: 'Shell guards: a quote in the middle of a word hides the path (touch "$HOME"/.claude/x goes through)'
column: Cancelled
order: 39
priority: medium
parent: null
createdAt: 2026-12-04T10:41:09.969Z
updatedAt: 2026-12-04T13:01:17.205Z
finishedAt: 2026-12-04T13:01:17.205Z
---

**[medium]** [out-of-scope] A quote in the middle of a word still hides the path from both guards, for every verb: `touch "$HOME"/.claude/x`, `cp a "$HOME"/.claude/x`, `cp a ~/".claude"/x` and `cp -t"$HOME"/.claude a` all answer `false` from `writesSharedTooling` (checked against this branch). `wordsOf` only takes a quote off the two ends of a word, so the word reaches `resolveWord` as `$HOME"/.claude/x`, which matches neither the `$HOME/` nor the `~/` prefix and resolves under the working folder. A worker writing `cp notes.md "$HOME"/.claude/rules/` — a common way to quote just the variable — changes the shared tooling with no refusal.

`joinedValue` is the same root cause patched one layer up: shell quote removal happens once per word, wherever the quote sits. Taking quotes out of the whole word where words are read (`wordsOf`, or in `resolveWord` before the `~`/`$HOME` match) would catch the mid-word case and make `joinedValue` and its two call sites unnecessary. Not this change's doing — it predates it and the change does not make it worse — so it goes to the follow-up issue.

Issue: https://github.com/naeemba/dashboard/issues/534
Review: https://github.com/naeemba/dashboard/pull/533#discussion_r4798698151
