---
id: b8ce2b2c-23ac-4f4e-9324-28c892cb772c
title: pane run refuses a just-claimed pane as busy (systemd-run seen as a command)
column: Done
order: 16.407960199004975
priority: high
parent: null
branch: pane-run-refuses-a-just-claimed-pane-as-bus
pullRequest: 289
createdAt: 2026-11-15T22:10:33.299Z
updatedAt: 2026-11-15T22:51:50.662Z
finishedAt: 2026-11-15T22:51:50.662Z
---

A pane that `pane claim` hands out can be refused by `pane run` as busy.

Seen 2026-11-16:
- After #287 merged, `pane release 0:1` printed "released 0:1; run-pr-loop-... was already removed".
- The next `pane claim` returned 0:1. Then `pane run 0:1 ...` failed: "0:1 is running systemd-run — claim another".
- `pane list` showed "0:1 terminal 2 idle".
- A second claim gave 0:2, which worked.

Likely cause: the pane's shell is started through systemd-run (scope.ts / spawn-scoped.ts, panes.slice). The busy check reads the pane's foreground process and sees the systemd-run wrapper as a running command, at least just after the shell is spawned. claim, list and run then disagree about whether the pane is free.

Fix at the root: one predicate for "this pane is free", exported from where the refusal is decided (errors-rule-1), and used by claim, list and run alike. The systemd-run wrapper, and whatever stands in for the shell inside the scope, must count as the shell rather than as a command. Add a test for that decision.

Do not bump the version.

<!-- comment 2026-11-15T22:15:36.359Z -->

Pull request #289 opened: pane run refuses a just claimed pane as bus https://github.com/naeemba/dashboard/pull/289

<!-- comment 2026-11-15T22:37:18.429Z -->

Review loop ended floor-addressed after 3 rounds (7 findings fixed, commits 8025532c 0d98338e 66ce7a60; main merged in for a card-file conflict). Not merged: once marked ready, Windows CI fails on the PR's own new test, src/main/panes/pane-shells.test.ts 'marks an in-process shell past its runner on its first output, so a systemd-run started later reads as a program' (expected undefined to be 'systemd-run'). Linux/mac checks pass and main is green on Windows. Run: https://github.com/naeemba/dashboard/actions/runs/43770100140

<!-- comment 2026-11-15T22:51:50.625Z -->

Pull request #289 merged: pane run refuses a just claimed pane as bus https://github.com/naeemba/dashboard/pull/289
