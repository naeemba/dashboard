---
id: 9a78133b-b6a1-4027-a68b-236fe9803772
title: project open refuses a folder name two known projects share, instead of picking one silently
column: Done
order: 718
priority: low
parent: null
branch: project-open-refuses-a-folder-name-two-know
pullRequest: 713
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-21T14:53:56.224Z
updatedAt: 2026-12-22T12:57:26.640Z
finishedAt: 2026-12-22T12:56:48.837Z
---

Left open by the review of #681 (src/main/projects/project-named.ts:51): the project lookup accepts a folder name even when more than one known folder has that name. With ~/a/dashboard and ~/b/dashboard both known, `project open dashboard` opens one of them without saying so.

Want: an ambiguous name is refused with the matching paths listed and how to name one (the path, or the project's name/aka); projects-decision-2 updated or superseded (ask its id with docs next-id); the refusal decided in project-named.ts and printed by its caller (errors-rule-1); a test.

<!-- comment 2026-12-22T12:42:27.894Z -->

Pull request #713 opened: Refuse a project name two open or recent folders could go by https://github.com/naeemba/dashboard/pull/713

<!-- comment 2026-12-22T12:56:04.430Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed a trailing-slash path that never matched and shared folderName with uniqueName (c9d795bcb), plus two docs fixes (66e3d8961). Nothing rejected, nothing open. CI green on the head commit.

<!-- comment 2026-12-22T12:56:48.707Z -->

Pull request #713 merged: Refuse a project name two open or recent folders could go by https://github.com/naeemba/dashboard/pull/713

<!-- comment 2026-12-22T12:57:26.559Z -->

Pull request #713 merged: Refuse a project name two open or recent folders could go by https://github.com/naeemba/dashboard/pull/713
