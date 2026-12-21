---
id: 7fbd34d8-b2b9-4e82-9206-7b07902dfcaf
title: project open finds an open project when projects.yaml does not exist
column: Done
order: 586
priority: medium
parent: null
branch: project-open-finds-an-open-project-when-pro
pullRequest: 681
createdAt: 2026-12-21T12:16:02.566Z
updatedAt: 2026-12-21T14:55:19.770Z
finishedAt: 2026-12-21T14:54:42.882Z
---

Size S.

Why: on 2026-12-21 main-insta-experiences ran `project open dashboard` to reach this project's main and got '~/.dashboard/projects.yaml does not exist yet', though both projects were open (project list showed them). It fell back to messaging by socket. The user then ran `project init`, which fixed it on this machine; any new install still hits it.

Acceptance:
- With no ~/.dashboard/projects.yaml, `project open <name>` (and the project_open MCP tool) finds a project that is open, or recent, by its name, the same as project list already shows them, and answers as it does today when the file lists it.
- A name that matches nothing still refuses, and its message still mentions `dashboard project init`.
- With the file present, behaviour is unchanged.
- Read src/main/projects/projects-file.ts (projectsListed) and project-named.ts (projectNamedInFile) first, and docs/projects and docs/manager decisions; do not undo a settled choice. If a decision says the file is required, stop and report instead of changing it.
- The decision gets its own small module or function with a .test.ts (workflow-rule-2); a refusal stays explained where it is decided (errors-rule-1).
- The projects feature docs change in the same PR.

Flow: failing test first and check it bites; tiny one-line commits `type(scope): subject`, no AI attribution; no em or en dashes in code, copy, docs or commits; pnpm check passes before the PR.

<!-- comment 2026-12-21T12:19:04.450Z -->

Ticket for the 2026-12-21 project open incident; flow per the user's feature workflow, size S.

<!-- comment 2026-12-21T13:02:06.419Z -->

Pull request #681 opened: fix(projects): find an open or recent project by name when projects.yaml does not exist https://github.com/naeemba/dashboard/pull/681

<!-- comment 2026-12-21T13:02:14.329Z -->

No review worktree: /pr-loop is not installed (no /Users/moharnadreza/.claude/commands/pr-loop.md); install it with `git clone https://github.com/naeemba/claude-pr-loop && cd claude-pr-loop && ./install.sh`, then start the review again

<!-- comment 2026-12-21T14:54:42.818Z -->

Pull request #681 merged: fix(projects): find an open or recent project by name when projects.yaml does not exist https://github.com/naeemba/dashboard/pull/681

<!-- comment 2026-12-21T14:55:19.728Z -->

Pull request #681 merged: fix(projects): find an open or recent project by name when projects.yaml does not exist https://github.com/naeemba/dashboard/pull/681
