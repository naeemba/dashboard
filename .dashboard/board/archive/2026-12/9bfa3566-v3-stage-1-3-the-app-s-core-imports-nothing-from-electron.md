---
id: 9bfa3566-752b-4464-bcae-54358a4df975
title: "v3 stage 1.3: the app's core imports nothing from Electron"
column: Done
order: 764
priority: high
milestone: v3
parent: null
branch: v3-stage-1-3-the-app-s-core-imports-nothing
pullRequest: 762
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-24T21:55:48.835Z
updatedAt: 2026-12-25T01:03:58.457Z
finishedAt: 2026-12-25T01:03:58.457Z
---

Goal: the app's logic (the plan's Core: projects, cards, queue, messages, budget, settings, records) imports nothing from Electron, so stage 2 can run it and agents apart from the window. Nothing visible changes.

- About ten files in src/main import from electron today. Sort them: shell (windows, browser pages, notices, updates, menus) may; core may not.
- Core gets what it needs passed in: paths, a clock, a way to send to the window, a way to show a notice. No framework and no container: plain arguments, as main.ts already does it.
- Hold it with the lint's import boundaries that already exist between processes, so a new import in core fails the check. Never an eslint-disable.
- main.ts stays wiring. If it is over the file limit or grows, split by what it wires.
- Do not make a separate process, and do not move files only to have new folder names. Move a file where the lint rule needs the folder to tell core from shell.

Tests: core starts in plain Node with a temporary folder and no Electron, in one test.

Read first: docs/research/v3-plan.md, then parts 2, 3, 6 and 10 of docs/research/v3-plan-details.md. main is v3 now; do not touch the 2.x branch.

Working rules: the person is asleep, so do not stop for a question that has a sensible answer: pick, and list the pick in the pull request. Stop only if the card turns out wrong. Keep the change to this card; a second problem becomes a line in your report. Update the feature docs in the same pull request. Never test against the real userData or the real ~/.dashboard: use a copy of the app with its own folders.

<!-- comment 2026-12-25T00:32:53.948Z -->

Pull request #762 opened: Start the app's core without Electron https://github.com/naeemba/dashboard/pull/762

<!-- comment 2026-12-25T01:02:56.088Z -->

Converged, ready to merge: #762. The review loop ran one round (5 findings, all low or nit; 5 addressed, 0 rejected; final check accepted all 5 commits) and CI passed on 114a81ddf. No design change. Left open: the comment at forge.config.ts:61 still says main.ts where it is now core.ts, because editing that file fails the README check without the readme-ok label.

<!-- comment 2026-12-25T01:03:58.296Z -->

Pull request #762 merged: Start the app's core without Electron https://github.com/naeemba/dashboard/pull/762
