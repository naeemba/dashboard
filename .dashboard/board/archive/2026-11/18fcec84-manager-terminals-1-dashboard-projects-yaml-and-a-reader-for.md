---
id: 18fcec84-94e9-47d3-8e94-fef0be4c80e7
title: "Manager terminals 1: ~/.dashboard/projects.yaml and a reader for it"
column: Done
order: 16.09950248756219
priority: high
parent: null
branch: work-board-card-18fcec84-94e9-47d3-8e94-fef
pullRequest: 156
updatedAt: 2026-11-01T13:44:46.867Z
finishedAt: 2026-11-01T13:44:46.867Z
---

Part of the parent card 'Manager terminals: ask the dashboard about any project and dispatch work into it'. Shape per project: name, aka (list of other names, e.g. the screensaver project is known as mandala), path, site, about (one line), deploy (list of name, role such as test or production, address; e.g. new-crm: test new-raxel, production armytech). Reader validates and names the line of a parse error. dashboard project find <word> matches name, aka and about; dashboard project list prints all. Depends on subtask 2 for the command name.

<!-- comment 2026-11-01T13:27:35.213Z -->

PR #156: ~/.dashboard/projects.yaml reader (src/main/projects/projects-file.ts, every problem with its line) and dashboard project list / find <word> (name, aka, about via ranked). Adds yaml 2.9.1. Version 2.34.0.

<!-- comment 2026-11-01T13:44:46.867Z -->

Shipped in PR #156: reviewed over 3 rounds (11 findings fixed), main merged in, version 2.35.0.
