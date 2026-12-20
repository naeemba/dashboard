---
id: 7ade5b82-4ab9-4cec-8dae-f4c4726ca610
title: Add a per-project docs directory with one brief spec per change
column: Done
order: 72
priority: medium
parent: null
branch: work-board-card-7ade5b82-4ab9-4cec-8dae-f4c
pullRequest: 100
updatedAt: 2026-10-31T21:46:16.448Z
finishedAt: 2026-10-31T21:46:16.448Z
---

Seed per-feature docs for this project and move the existing docs into them.

Layout:

    docs/
      README.md              index: feature, one line, link
      <feature>/
        README.md            files the feature owns, what it does, acceptance scenarios, open questions
        hard-rules.md        only when one exists
        decisions.md         only when one exists
        history.md           one line per merged change: date, PR, why

Only README.md is required per feature; the other three appear with their first entry. Each file stays under 80 lines, history.md exempt; over the cap means the feature is two features.

The feature README owns its file list; docs/README.md is the index only, so a file is claimed in one place.

README.md carries 2 to 5 acceptance scenarios, Given/When/Then, one line each. A change that moves behaviour edits a scenario; the diff shows it.

Every entry in hard-rules.md and decisions.md has a stable id, <feature>-rule-N and <feature>-decision-N, never renumbered. history.md lines, PRs and commits cite the id, so the link survives rewording. Scenarios in README.md stay unnumbered.

For dashboard: about 7 features (panes, nvim, board, notes, remote host, settings, help). docs/decisions.md entries move into each feature's decisions.md; docs/hard-rules.md entries into each feature's hard-rules.md, cross-cutting ones stay in CLAUDE.md. Board card notes and superpowers session specs are the input for history.md lines; the session spec is not the record.

CLAUDE.md gets one line: feature docs live in docs/; a change to a feature's files changes its docs in the same PR.

Outside this card: the rule text goes in dotfiles/claude/rules/ as a global rule, and a hook fails a PR that touches owned files without touching the feature's docs.

<!-- comment 2026-10-31T21:29:00.940Z -->

Shipped in #100: docs/README.md index, 15 feature folders plus conventions and workflow, every old rule and decision moved under a stable id, history.md seeded from 88 merged PRs, CLAUDE.md points at ids. Version 2.5.1.

<!-- comment 2026-10-31T21:46:16.448Z -->

Shipped in PR #100: each feature gets a docs folder with its rules, decisions and history; CLAUDE.md rules point at their ids. Review loop: 1 round, 4 low/nit findings fixed.
