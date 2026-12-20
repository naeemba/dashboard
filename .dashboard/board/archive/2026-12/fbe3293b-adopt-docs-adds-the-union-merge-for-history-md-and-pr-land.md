---
id: fbe3293b-9add-4832-bc72-f16f4533b013
title: /adopt-docs adds the union merge for history.md, and pr land merges the base itself when only those files conflict
column: Done
order: 522
priority: low
parent: null
branch: adopt-docs-adds-the-union-merge-for-history
pullRequest: 619
createdAt: 2026-12-07T13:44:38.925Z
updatedAt: 2026-12-09T10:22:22.695Z
finishedAt: 2026-12-09T10:22:22.695Z
---

new-crm: `pr land 1437 && pr land 1440` → "conflicts with main: docs/roadmaps/storefront-fred.md, docs/storefront/history.md"; three history.md conflicts in a day, each two pull requests appending at the end. One cost main 6 calls and a CI run, one a 3.5-minute subagent run with a full check. The dashboard repo has `docs/**/history.md merge=union` in .gitattributes; src/main/skills/adopt-docs-skill.ts does not write it and new-crm has none.

Wanted: /adopt-docs adds that line (skills-decision-2: the docs pattern and the skill change together). Verify whether GitHub's mergeability check honours merge attributes; if it does not, pr land does the merge of the base locally when every conflicted file is a union-merge file, pushes and goes on waiting.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-09T10:12:22.412Z -->

Pull request #619 opened: /adopt-docs adds the union merge for history.md to .gitattributes https://github.com/naeemba/dashboard/pull/619

<!-- comment 2026-12-09T10:21:44.126Z -->

Review loop: converged, ready to merge. 1 round; one low finding fixed in d217b956 (a .gitattributes the skill creates is now listed under ## Files of the feature that owns repo tooling). CI green on the head commit. The pr land half was already in main (pushCleanMerge since 7557f03a, because GitHub ignores merge drivers); projects moved by /adopt-docs before this, such as new-crm, still need the line added by hand.

<!-- comment 2026-12-09T10:22:22.657Z -->

Pull request #619 merged: /adopt-docs adds the union merge for history.md to .gitattributes https://github.com/naeemba/dashboard/pull/619
