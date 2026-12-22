---
id: 50d0fe18-0eaa-4cf1-ad84-dadc570a41ae
title: "Work-card and browser skills: confirm the review started, and give long commands a timeout"
column: Done
order: 16.62686567164179
priority: high
parent: null
branch: work-card-and-browser-skills-confirm-the-re
pullRequest: 432
createdAt: 2026-11-28T09:30:29.999Z
updatedAt: 2026-11-28T10:10:00.610Z
finishedAt: 2026-11-28T10:10:00.610Z
---

Night retro 2026-11-28. (1) kamandsystem: workers opened #61-#63 and ended their turns on 'the review loop will pick it up'; main ended its own turn on 'its review loop runs next'; nothing checked, and nothing ran for 5 h. The work-card skill (src/main/skills/work-card-skill.ts, the review-loop ending) should have the worker confirm a review actually started (pane queue / the card's line / a 'review started' comment) within a few minutes and say so in its report, and the dispatch prompt main follows should say main confirms it too. (2) Long checks and dev servers died at the 30-minute background default: a dev server started with run_in_background and no timeout (kamandsystem 22:10, died ~22:40), gates auto-backgrounded and killed (new-crm). The work-card skill and the dashboard-browser skill should say: start a dev server or a long check in the background with an explicit timeout (7200000), and after a 'stopped at its time limit' notice read the output file before re-running. Keep each skill within its word budget; docs in docs/skills.

<!-- comment 2026-11-28T09:42:30.787Z -->

Pull request #432 opened: Main confirms a card's review started, and long commands get the longest background timeout https://github.com/naeemba/dashboard/pull/432

<!-- comment 2026-11-28T10:08:31.141Z -->

Review loop: floor-addressed after 2 rounds, CI green on the head commit, no conflicts. Converged, ready to merge. Commits 3aab9611, 9d936ae8, 304bbf90, e1ebb67a. Last pass: main also takes 'already being reviewed' from board review as proof a review started, since the review often reuses the reporter's pane number, and the mainPrompt pane table gained a status row.

<!-- comment 2026-11-28T10:10:00.572Z -->

Pull request #432 merged: Main confirms a card's review started, and long commands get the longest background timeout https://github.com/naeemba/dashboard/pull/432
