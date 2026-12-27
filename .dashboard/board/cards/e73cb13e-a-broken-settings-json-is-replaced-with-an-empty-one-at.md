---
id: e73cb13e-3f16-420e-ba74-50e7888a571f
title: "A broken settings.json is replaced with an empty one at launch: do not start, say what is wrong"
column: Todo
order: 0
priority: high
milestone: v3
parent: null
createdAt: 2026-12-27T00:14:46.742Z
updatedAt: 2026-12-27T00:14:46.742Z
---

Found 2026-12-27 on main (84734e6b1), in an isolated copy: settings.json with one comma too many, then a launch. The app reads it as the defaults, finds no host token, makes one and saves (core.ts keepHostToken, settings-store.ts writeSettings). The whole file is replaced: theme, font, keys, workers, profiles and rules are gone, with no copy and no word. After that the file reads, so the refusal of #823 (agents-decision-19) never comes and main opens as a Claude screen with no sandbox.

Decided by the person:
1. A settings.json that does not read stops the launch. The app says which file, which line and what is wrong, and does not touch the file.
2. A JSON schema of settings.json, so an editor marks a mistake as it is typed and another tool can be asked to fix the file.

Also: no save may write over a file that does not read, while the app runs either (writeSettings, withFilesOwn). Tests: a broken file is the same bytes after a launch and after a save.

Not decided: a file that reads but has a wrong value (an unknown agent, a word for a number).
