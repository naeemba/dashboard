---
id: 79b80d8d-7fe8-4b96-8ad1-ef01297c2ba9
title: Cap each help dialog blurb
column: Done
order: 146
priority: medium
parent: null
branch: work-board-card-79b80d8d-7fe8-4b96-8ad1-ef0
pullRequest: 184
updatedAt: 2026-11-02T01:30:18.814Z
finishedAt: 2026-11-02T01:30:18.814Z
---

Terminals help is 4,563 words, its blurb 1,129 before the first key. Cap blurbs at about 60 words with a test in help.test.ts; detail moves to docs. Cost small. (docs/review/2026-11-01.md U2)

<!-- comment 2026-11-02T01:30:18.814Z -->

Shipped in #184: every help blurb rewritten to at most 60 words (BLURB_WORD_LIMIT); help.test.ts fails a blurb over the cap or one naming its own group's keys by spelling; the full prose moved to each feature's README under On screen; keys-rule-2 and CLAUDE.md updated.
