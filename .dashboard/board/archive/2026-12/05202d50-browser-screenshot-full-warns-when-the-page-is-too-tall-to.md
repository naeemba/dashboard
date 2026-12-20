---
id: 05202d50-24c7-4977-be45-f308b91dba8f
title: browser screenshot --full warns when the page is too tall to read once shrunk
column: Done
order: 479
priority: low
parent: null
branch: browser-screenshot-full-warns-when-the-page
pullRequest: 567
createdAt: 2026-12-06T13:37:45.468Z
updatedAt: 2026-12-06T14:03:38.675Z
finishedAt: 2026-12-06T14:03:38.675Z
---

User ask (2026-12-06). Screenshots are lossless PNG (browser-page.ts shot: format png), full pages up to 4000x16000. Claude prices an image by pixels after shrinking it to ~1.15 megapixels, so file size costs nothing but a tall full-page shot is shrunk until its text is unreadable: the tokens buy nothing. When a --full shot's height/width would shrink text below readable (e.g. taller than ~3x its width, or the scale to 1.15MP under ~0.5), add a line to the answer: 'page is <h>px tall: shrunk to fit, its text will not be readable; use --element <css> or a viewport shot of the part you need'. Still save the picture. Decision module with a test; one line in the dashboard-browser skill.

<!-- comment 2026-12-06T13:48:25.718Z -->

Overlap before starting: PR #566 (card 8f1d259e, iframe snapshot) changes src/main/browser/browser-page.ts, src/main/skills/dashboard-browser-skill.ts and docs/browser/{README,decisions,history}.md. This card needs browser-page.ts (fullShot/screenshot, lines 274-299, which #566 does not touch: it changes evaluate/scriptAnswer/snapshot), plus a new decision module + test, one line in dashboard-browser-skill.ts, and docs/browser. Card 692e893f (click/type answer what changed, snapshot region) has no commits yet but will likely touch browser-page.ts and the skill too. Expected conflicts: textual only (skill line, history.md line, possibly a decision id).

<!-- comment 2026-12-06T13:52:36.522Z -->

Pull request #567 opened: browser screenshot --full: say when the page is too tall to read once shrunk https://github.com/naeemba/dashboard/pull/567

<!-- comment 2026-12-06T14:02:31.114Z -->

Review loop converged in 2 rounds, ready to merge. CI green on the head commit. Fix 3a284e7d: the shrink is now computed from the high-res tier's caps (2576 px long edge, 4784 tokens, warn below half scale) instead of the card's example 1.15 MP + 3:1 ratio, which warned on phone pages that aren't shrunk at all. The note now names the page's real height, not the 16000 px cap. Nothing left open.

<!-- comment 2026-12-06T14:03:38.642Z -->

Pull request #567 merged: browser screenshot --full: say when the page is too tall to read once shrunk https://github.com/naeemba/dashboard/pull/567
