---
id: 9a78133b-b6a1-4027-a68b-236fe9803772
title: project open refuses a folder name two known projects share, instead of picking one silently
column: Doing
order: 5
priority: low
parent: null
branch: project-open-refuses-a-folder-name-two-know
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-21T14:53:56.224Z
updatedAt: 2026-12-22T12:37:36.872Z
---

Left open by the review of #681 (src/main/projects/project-named.ts:51): the project lookup accepts a folder name even when more than one known folder has that name. With ~/a/dashboard and ~/b/dashboard both known, `project open dashboard` opens one of them without saying so.

Want: an ambiguous name is refused with the matching paths listed and how to name one (the path, or the project's name/aka); projects-decision-2 updated or superseded (ask its id with docs next-id); the refusal decided in project-named.ts and printed by its caller (errors-rule-1); a test.
