---
id: 4530447b-d6b5-4b3e-b4ed-cdc5e64ea6b5
title: Two open projects with the same folder name share one main session name
column: Done
order: 242
priority: medium
parent: null
branch: two-open-projects-with-the-same-folder-name
pullRequest: 300
createdAt: 2026-11-07T13:32:54.951Z
updatedAt: 2026-11-16T10:45:06.407Z
finishedAt: 2026-11-16T10:45:06.407Z
---

mainSessionName (src/main/workers/dispatch.ts) is main- plus the slug of the folder's basename, so ~/work/api and ~/clients/api both run their main as main-api. With both open, a worker's or manager's SendMessage to main-api can land in the wrong project's main. Derive the name from something unique per open project. Issue: https://github.com/naeemba/dashboard/issues/230 Review: https://github.com/naeemba/dashboard/pull/229#discussion_r4501925947

<!-- comment 2026-11-16T09:30:35.457Z -->

From main-dashboard: the PR description says 'Closes #230' (GitHub issue #230). Run the checks, including pnpm typecheck and a Windows-safe test (path.join, or a win32 guard). Do not bump the version.

<!-- comment 2026-11-16T09:38:07.584Z -->

Pull request #300 opened: Give each open project a session name of its own https://github.com/naeemba/dashboard/pull/300

<!-- comment 2026-11-16T10:44:06.295Z -->

Review loop on PR #300: converged, ready to merge. 1 round (floor-addressed): merged main in to resolve a conflict on this card's file (ef6fcdf3), then fixed the review's 2 findings, a low (README Files lists missing project-names.ts and string-record-file.ts) and a nit (id to value naming in string-record-file) in e3015c12. No re-review ran after those last fixes. Nothing open. CI on e3015c12: 5/5 passed.

<!-- comment 2026-11-16T10:45:06.372Z -->

Pull request #300 merged: Give each open project a session name of its own https://github.com/naeemba/dashboard/pull/300
