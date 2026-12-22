---
id: 314ecc8a-54b3-4aa1-8bbb-e0f37c4e72a3
title: Work-card skill numbers new doc ids instead of writing -next
column: Done
order: 16.616915422885572
priority: high
parent: null
branch: work-card-skill-numbers-new-doc-ids-instead
pullRequest: 430
createdAt: 2026-11-27T21:54:15.059Z
updatedAt: 2026-11-28T03:19:51.629Z
finishedAt: 2026-11-28T03:19:51.629Z
---

Retro 2026-11-28: the work-card skill (generated from src/main/skills/work-card-skill.ts) tells a worker to write a new id as <feature>-decision-next and number it last, but this repo's commit-time markdown check refuses any -next id: s24 had 6 refused commits, main warned another worker by hand. Numbering also races open pull requests (one took workers-decision-12 while another guessed it; another guessed browser-decision-13 for 11). Wanted: the skill tells the worker to take the next free number from origin/main and the ids the open pull requests add (gh pr diff), before the first commit, and to re-check after merging main; drop the -next instruction. Check adopt-docs-skill.ts for the same -next wording (skills-decision-2: the pattern spreads to every project).

<!-- comment 2026-11-28T02:51:10.393Z -->

Pull request #430 opened: Work-card numbers a new docs id before its commit, not as -next https://github.com/naeemba/dashboard/pull/430

<!-- comment 2026-11-28T03:18:16.670Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed). Round 1 fixed 3 review threads (aa5e3e8d). Round 2 fixed 1 nit (642de86d): the decisions.md:29 note on the number of pull requests read gave 200 for both forges, and GitLab is 100. The final check accepted it. No conflicts, nothing blocked on a person, CI green on the head commit. Step 1 printed 'was ready', so the pull request is marked ready again.

<!-- comment 2026-11-28T03:19:51.597Z -->

Pull request #430 merged: Work-card numbers a new docs id before its commit, not as -next https://github.com/naeemba/dashboard/pull/430
