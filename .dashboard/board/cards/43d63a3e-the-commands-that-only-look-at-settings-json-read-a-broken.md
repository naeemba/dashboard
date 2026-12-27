---
id: 43d63a3e-1aa5-48f5-93f0-841b85cc430b
title: The commands that only look at settings.json read a broken one as the defaults
column: Backlog
order: 100
priority: medium
parent: null
createdAt: 2026-12-27T00:41:02.439Z
updatedAt: 2026-12-27T00:41:02.439Z
---

`dashboard budget`, `dashboard workers` and the feature switches of a command read settings.json through `readSettings`, which takes a file that does not read for the defaults.

- `dashboard budget` (`src/main/command/budget-program.ts:37`): with `weeklyCap: 74` and one comma too many in the file, it prints "no weekly cap set: set one with `budget --cap <n>`" and exits 2, so a loop stops on a cap that is set. `--cap` then refuses the same file.
- `dashboard workers` (`src/main/command/workers-program.ts:17`): shows the shipped model and caps, not the ones the running app uses.
- `loadFeatureSwitches` (`src/main/features/switches.ts:43`): a command run outside the runner reads every feature as on, also one switched off.

`storedSettings` already has the sentence with the line and the mistake; the two commands can print it and exit as they do for a write.

Issue: https://github.com/naeemba/dashboard/issues/826
Review: https://github.com/naeemba/dashboard/pull/825#discussion_r5063712105
