---
id: bcd8199a-c112-4947-91f3-4450820cce95
title: "One script takes the app's pull request screenshots: stage, launch, dismiss What's new, shoot, tear down"
column: Done
order: 496
priority: medium
parent: null
branch: one-script-takes-the-app-s-pull-request-scr
pullRequest: 590
createdAt: 2026-12-07T13:44:16.944Z
updatedAt: 2026-12-07T15:01:04.293Z
finishedAt: 2026-12-07T15:01:04.293Z
---

The usage-popup worker spent about 30 calls and 4 minutes working out how to screenshot the app: read docs/performance/README.md, old screenshots/* branches and a merged pull request's body, started headless weston, ran stage-screenshots.sh, wrote /tmp shoot.mjs, esc.mjs and kill.mjs, found the What's new dialog covering the first shot, then pushed an orphan branch. `sed -n 1,60p docs/screenshots/README.md` → no such file. It ran pkill -f weston beside the running app.

Wanted: one script (scripts/screenshot.mjs or similar) taking the keys to press, the theme and the output file, which stages the demo instance, launches it apart from the running app, dismisses What's new, shoots under the default theme and Catppuccin Mocha, pushes to the orphan screenshots branch and tears down only what it started; a short entry in the workflow docs that work-card points UI cards at. Never touches the running app (workflow-rule-1).

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T14:44:40.387Z -->

Pull request #590 opened: One script takes a pull request's screenshots of the app: stage, launch, shoot both themes, push, tear down https://github.com/naeemba/dashboard/pull/590

<!-- comment 2026-12-07T15:00:15.247Z -->

Review loop converged in 2 rounds, ready to merge. Fixed: stopWeston raced the next run's weston probe, an early launcher exit waited 60s silently (f6399a75), weston unref'd so a normal exit stops it (908f6000). Nothing open; CI green on the head commit.

<!-- comment 2026-12-07T15:01:04.256Z -->

Pull request #590 merged: One script takes a pull request's screenshots of the app: stage, launch, shoot both themes, push, tear down https://github.com/naeemba/dashboard/pull/590
