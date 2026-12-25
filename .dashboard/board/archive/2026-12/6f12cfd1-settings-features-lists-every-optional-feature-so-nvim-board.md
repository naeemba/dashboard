---
id: 6f12cfd1-db24-4d09-8242-d736464637b0
title: Settings → Features lists every optional feature, so nvim, Board, Notes, Files can be hidden
column: Done
order: 785
priority: medium
parent: null
branch: settings-features-lists-every-optional-feat
pullRequest: 788
assignee: benyamin chehrazi
agent: terminal 2
createdAt: 2026-12-25T20:19:01.395Z
updatedAt: 2026-12-25T21:41:25.807Z
finishedAt: 2026-12-25T21:41:19.986Z
---

Benyamin wants to hide the project tabs he doesn't use (nvim, Notes and others) from Settings. features.ts already marks board, workers, browser, files, notes, editor (nvim), manager, jobs, usage and others as optional, and settings.features stores the choices. But src/renderer/settings/settings-sections.ts's Features section has only the Browser toggle. Add a toggle row for every optional feature in FEATURES, each with a one-line description of what turning it off hides or stops, derived from FEATURES so a new optional feature gets its row. Respect needs (e.g. a feature that needs another one). Check by hand that turning each off hides its tab at the bottom of the project page and its keys, and that turning it on brings them back without a restart. If a feature can't turn off cleanly, say so rather than hiding it badly. Docs: settings README and features README.

<!-- comment 2026-12-25T20:44:16.795Z -->

Pull request #788 opened: settings: a row for every optional feature, and each one turns off cleanly https://github.com/naeemba/dashboard/pull/788

<!-- comment 2026-12-25T20:45:08.473Z -->

Pull request #788 opened: settings: a row for every optional feature, and each one turns off cleanly https://github.com/naeemba/dashboard/pull/788

<!-- comment 2026-12-25T21:41:19.829Z -->

Pull request #788 merged: settings: a row for every optional feature, and each one turns off cleanly https://github.com/naeemba/dashboard/pull/788

<!-- comment 2026-12-25T21:41:25.641Z -->

Pull request #788 merged: settings: a row for every optional feature, and each one turns off cleanly https://github.com/naeemba/dashboard/pull/788
