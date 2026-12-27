---
id: e73cb13e-3f16-420e-ba74-50e7888a571f
title: "A broken settings.json is replaced with an empty one at launch: do not start, say what is wrong"
column: Done
order: 816
priority: high
milestone: v3
parent: null
branch: a-broken-settings-json-is-replaced-with-an
pullRequest: 825
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-27T00:14:46.742Z
updatedAt: 2026-12-27T01:05:24.376Z
finishedAt: 2026-12-27T01:05:00.717Z
---

Found 2026-12-27 on main (84734e6b1), in an isolated copy: settings.json with one comma too many, then a launch. The app reads it as the defaults, finds no host token, makes one and saves (core.ts keepHostToken, settings-store.ts writeSettings). The whole file is replaced: theme, font, keys, workers, profiles and rules are gone, with no copy and no word. After that the file reads, so the refusal of #823 (agents-decision-19) never comes and main opens as a Claude screen with no sandbox.

Decided by the person:
1. A settings.json that does not read stops the launch. The app says which file, which line and what is wrong, and does not touch the file.
2. A JSON schema of settings.json, so an editor marks a mistake as it is typed and another tool can be asked to fix the file.

Also: no save may write over a file that does not read, while the app runs either (writeSettings, withFilesOwn). Tests: a broken file is the same bytes after a launch and after a save.

Not decided: a file that reads but has a wrong value (an unknown agent, a word for a number).

<!-- comment 2026-12-27T00:17:29.242Z -->

Both parts go in one pull request: the launch that stops and says the file, line and mistake, and the JSON schema.

- The launch stops only for a file that is there and does not read as JSON, or holds no object. No file is a new user, as today.
- Workers left running by the last run are not touched by a launch that stops.
- The error is seen by a person who starts the app from its icon, not only in a terminal, on Linux, Mac and Windows.
- The schema is tied to the settings type or its parser by a test, so a new setting without its line in the schema fails. It covers profiles, rules and projects, which are written by hand. Say in the docs how an editor finds it, working offline and matching the installed version. The app must keep a $schema line in the file through its own saves and the launch tidy.
- A file that reads but has a wrong value keeps today's behaviour; the schema marks it in an editor.

<!-- comment 2026-12-27T00:34:59.592Z -->

Pull request #825 opened: settings: a settings.json that does not read stops the launch, and a schema for editors https://github.com/naeemba/dashboard/pull/825

<!-- comment 2026-12-27T01:02:44.264Z -->

Review of #825 converged, ready to merge: 2 rounds, 6 findings fixed, CI green on ff209bde6. One medium finding left out of scope, in issue #826: read-only commands (dashboard budget, dashboard workers, the feature switches) still read a broken settings.json as the defaults.

<!-- comment 2026-12-27T01:05:00.639Z -->

Pull request #825 merged: settings: a settings.json that does not read stops the launch, and a schema for editors https://github.com/naeemba/dashboard/pull/825

<!-- comment 2026-12-27T01:05:24.143Z -->

Pull request #825 merged: settings: a settings.json that does not read stops the launch, and a schema for editors https://github.com/naeemba/dashboard/pull/825
