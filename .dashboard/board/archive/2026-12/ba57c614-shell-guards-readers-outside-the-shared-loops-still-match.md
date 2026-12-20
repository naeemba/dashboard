---
id: ba57c614-7ddc-4fc7-b305-19ea1628d651
title: "Shell guards: readers outside the shared loops still match the raw line"
column: Done
order: 483
priority: medium
parent: null
branch: shell-guards-readers-outside-the-shared-loo
pullRequest: 570
createdAt: 2026-12-06T12:10:36.655Z
updatedAt: 2026-12-06T15:10:35.934Z
finishedAt: 2026-12-06T15:10:35.934Z
---

Some readers outside the three shared loops still match the raw line, so a quoted spelling that bash reads as the same word gets past them. Each case was checked on this branch:

- `find ~/.claude $'-delete'`: `shellWrites` returns `[]`, and bash deletes `~/.claude`. `foundWrites` tests `/\s-delete(?=\s|$)/` and `/\s-(?:fprint0?|fprintf|fls)\s+(\S+)/` on the raw part.
- `find ~/.claude -exec rm -rf {} $';'`: no nested command comes back, because the end regex in `nestedCommands` knows only `\;`, `';'`, `";"` and `+`. The `';'` spelling of the same line returns `rm -rf ~/.claude`.
- `open -a $'Dashboard'`: `stopsRunningApp` returns false, while `open -a Dashboard` returns true. `running-app-guard.ts:203` matches `-a\s+["']?Dashboard` on the raw part.
- `env X='a b' rm -rf ~/.claude/x`: `pastWrappers` cuts at `\s` and dequotes each `\S+` piece. This one is already on the board as "Guards cut a wrapper's quoted value with a space as two words".

The fix for each is to read from `invocation(…).words` or `wordsOf` instead of the raw part. This predates the PR, which lists it under "Not done here". It is filed so that it outlives this PR's card.

Cost: a worker can delete ~/.claude with find ~/.claude $'-delete', or run rm through find -exec … $';', and the guards let it through.

Issue: https://github.com/naeemba/dashboard/issues/560
Review: https://github.com/naeemba/dashboard/pull/558#discussion_r4816677282

<!-- comment 2026-12-06T14:51:52.129Z -->

Left for another card. These readers still match the raw line: WRITES_INTO (running-app-guard.ts) and CGROUP_WRITE (heavy-runs.ts) both run SHELL_REDIRECT on raw text, so `echo x > ~/.local/opt/dash''board/x` gets through. shellBody's Windows branch finds -c, -Command and /c with a raw regex, so `pwsh $'-c' '…'` hides its body from every guard. The env/pastWrappers case on this card is already fixed on main by an earlier PR.

<!-- comment 2026-12-06T14:56:35.716Z -->

Pull request #570 opened: Shell guards: read find's -delete, -fprint, -exec end and open -a from the words bash hands the verb https://github.com/naeemba/dashboard/pull/570

<!-- comment 2026-12-06T15:09:05.684Z -->

Review loop converged after 1 round (floor-addressed), ready to merge. Fixed 3 low/nit threads: a ponytail: comment on foundWrites naming the wider refusal (find -name '-delete' is refused), the decisions/history wording now says the words are read as well as the raw line, and namesInstalled was dropped for tells(). Commits 44a7ae1c, 21ec1e76, 508c67b7. CI green on the head commit. Nothing left open.

<!-- comment 2026-12-06T15:10:35.866Z -->

Pull request #570 merged: Shell guards: read find's -delete, -fprint, -exec end and open -a from the words bash hands the verb https://github.com/naeemba/dashboard/pull/570
