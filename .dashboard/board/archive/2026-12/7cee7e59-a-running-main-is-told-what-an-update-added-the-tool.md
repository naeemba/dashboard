---
id: 7cee7e59-b92f-4edb-ac93-2be67a05b1cf
title: A running main is told what an update added, the tool descriptions name the new verbs, and worker defaults have a command
column: Done
order: 514
priority: medium
parent: null
branch: a-running-main-is-told-what-an-update-added
pullRequest: 610
createdAt: 2026-12-07T13:43:19.080Z
updatedAt: 2026-12-08T15:27:38.205Z
finishedAt: 2026-12-08T15:27:38.205Z
---

- pragma: the person said "use fable as model"; main answered "I have no way to set that from here" for an hour (4 person turns, one /model typed by hand), then found --model by grepping help, hand-edited ~/.config/dashboard/settings.json with jq and said it had not confirmed the app picks it up without a restart.
- job-search after 2.70.0: loaded 5 of 21 browser tools, never the skill; 24 browser_eval calls all `file` and 0 `code`, 13 browser_read with 0 find/scroll/selector, 0 snapshot/click/type; scripts written by heredoc first. Sending 5 invites took 14 evals.

Wanted:
- When the app a session runs under changes build, its main is typed one short note: the commands and options the new build added (from the release notes), once.
- The MCP tool descriptions carry the verbs themselves (browser_eval: pass `code` inline, `file` only for a long script; browser_read: `find` for one fact; browser_click and browser_type answer what changed), since a session that skips the skill still reads those.
- A command for worker defaults (like budget --cap) that sets workers.model and workers.effort and answers whether it applies without a restart; the injected main prompt names --model, --effort and --mode.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T14:58:22.961Z -->

Card d7145073 adds a `dashboard workers` noun (src/main/command/workers-cli.ts, workers-program.ts, action settings.every-model in src/main/actions/settings/workers.ts, writeSettingsSection in settings-store.ts, MCP tool 'workers'): bare prints workers.model/effort/everyModel, --every-model <name|none> sets the override. Add --model and --effort as further flags there rather than a second command.

<!-- comment 2026-12-08T15:13:49.444Z -->

Pull request #610 opened: A running main is told what a new build added; workers --model and --effort set the defaults https://github.com/naeemba/dashboard/pull/610

<!-- comment 2026-12-08T15:26:21.473Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed: the record of which build a main was told about is now kept per project, so telling one project's main no longer skips the others (command-surface.ts); workers usage text re-flowed. Round 2 re-review: nothing open. Commit b705fadf. CI green on the head commit. Scope unchanged.

<!-- comment 2026-12-08T15:27:38.121Z -->

Pull request #610 merged: A running main is told what a new build added; workers --model and --effort set the defaults https://github.com/naeemba/dashboard/pull/610
