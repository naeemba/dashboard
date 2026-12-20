---
id: 6fce8127-700e-4e1b-b7e1-fe2bae805b52
title: 'Guards read a quoted verb as no verb: "rm" ~/.claude/x and "claude" get through'
column: Cancelled
order: 41
priority: low
parent: null
createdAt: 2026-12-04T11:26:43.710Z
updatedAt: 2026-12-04T13:01:31.410Z
finishedAt: 2026-12-04T13:01:31.410Z
---

`invocation` matches the verb as raw text, so a quoted verb isn't one. The PR's "a word's quotes are taken off wherever they stand" applies to every word but the verb. These were checked on this branch, and none of it is new:

- `shellWrites('"rm" ~/.claude/x', '/w')` and `shellWrites("r'm' ~/.claude/x", '/w')` both answer `[]`. The shared-tooling guard lets `"rm" ~/.claude/settings.json` through and the file is deleted.
- `startsClaude('"claude"')` is false, so `pane send` types it into a shell and an unconfigured Claude starts. Through this PR's `find -exec` reading, `find . -exec "claude" \;` is the same.
- The heavy-run guard's own word reading does catch `"pnpm" test`, so the guards disagree on the same line.

Fix: in `invocation`, also match a verb wrapped in quotes or split by them (dequote the first word after `PREFIX` before testing it against `verbs`). Every guard reads the verb there, so one fix covers them all. Out of scope for this PR: it predates the change and the change doesn't make it worse.

Issue: https://github.com/naeemba/dashboard/issues/537
Review: https://github.com/naeemba/dashboard/pull/536#discussion_r4799168227
