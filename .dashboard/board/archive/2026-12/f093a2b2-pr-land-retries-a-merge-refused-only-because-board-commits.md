---
id: f093a2b2-bafb-448b-b89c-5df3ccacd581
title: pr land retries a merge refused only because board commits moved the base
column: Done
order: 471
priority: medium
parent: null
branch: pr-land-retries-a-merge-refused-only-becaus
pullRequest: 556
createdAt: 2026-12-05T21:49:45.030Z
updatedAt: 2026-12-06T11:53:35.254Z
finishedAt: 2026-12-06T11:53:35.254Z
---

Friction entry d54f8037: pr land failed with 'Base branch was modified' when a board write (comment/add/move) committed to main between the land's check and its merge (#515, #533). The base moved only by .dashboard/ board commits, which never change what CI tested; pr land should merge again (bounded retries) when every commit the base gained since its check touches only .dashboard/, and stop as today otherwise.

<!-- comment 2026-12-06T11:33:34.695Z -->

Pull request #556 opened: pr land merges again when only board commits moved the base https://github.com/naeemba/dashboard/pull/556

<!-- comment 2026-12-06T11:52:01.647Z -->

Review loop converged, ready to merge. 2 rounds, 5 findings addressed, 0 rejected, nothing open. Round 1 changed the compare: the land now reads main's tip just before the merge and checks commits since then, instead of since baseRefOid (the base at the last push). Round 2 fixed tests: the tip read is checked to come before the merge, and tests are renamed. Commits 3417b364, e65ae751, cdd1bd19. CI green on cdd1bd19, merges cleanly into main.

<!-- comment 2026-12-06T11:53:35.216Z -->

Pull request #556 merged: pr land merges again when only board commits moved the base https://github.com/naeemba/dashboard/pull/556
