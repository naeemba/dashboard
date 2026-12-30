---
id: 567feef0-959b-46d3-9798-29c543d551ad
title: "[Improve] projects.yaml is parsed once, and records are saved without waiting for the disk"
column: Done
order: 839
priority: high
milestone: v3
parent: null
branch: improve-projects-yaml-is-parsed-once-and-re
pullRequest: 861
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-30T14:28:56.380Z
updatedAt: 2026-12-30T14:59:00.194Z
finishedAt: 2026-12-30T14:59:00.194Z
---

**1. projects.yaml**

- Now: 47% of the main process's work is parsing `projects.yaml`. Each `workers:read` finds the project of every worker's folder, and that parses the whole file again for every worker and every open project. It causes most of the freezes of 0.1 to 0.3 s.
- Better: the parsed file is kept, and parsed again only when the file changed. This sits in the shared place all readers go through, so a change written by the app, by the command or by hand is still seen at once.
- Where: `projectsIn` and `parseDocument` in `src/main/projects/projects-file.ts`; the calls come from `slotOf` in `src/main/workers/session-request-ports.ts` (`projectOfFolder` with `projectWorktreeRoots`).

**2. Saving records**

- Now: saving records held the main process for 0.37 s once. `src/main/records/open-records.ts` sets write-ahead logging and leaves `synchronous` at full.
- Better: `synchronous = NORMAL`.
- Decided: the person accepted that a power cut can lose the last records.
- Where: `src/main/records/open-records.ts`
- Found in: a 20-minute CPU recording of the installed app at v3.0.0-alpha.2 with real projects, on 2026-12-30. The main process was busy 8.9% of the time.

<!-- comment 2026-12-30T14:36:34.286Z -->

Built and opened https://github.com/naeemba/dashboard/pull/861 (not merged; marked as needing human review because it changes record durability).
1. projectsListed in src/main/projects/projects-file.ts keeps the last text that parsed and its projects. The file is still read on every call and compared by text, so any edit is seen at the next read: about 4 µs against 0.9 ms a parse. There is no projectsIn in the code; projectsListed is the shared place. A file with a mistake is not kept, so it is parsed each time until fixed.
2. src/main/records/open-records.ts sets synchronous = NORMAL; records-decision-1 updated.
pnpm check passes (9762 tests); each new test fails when its change is broken. Not measured again in the installed app, which needs a rebuild and restart.
Left out: slotOf still resolves real paths of the listed projects per open project, estimated 1 ms at worst with 8 open. No card made.

<!-- comment 2026-12-30T14:36:39.043Z -->

Ship passed: PR 861 is open with both changes: projects.yaml is parsed again only when its text changed, and records save with synchronous = NORMAL. pnpm check passes; it awaits human review, and the speed-up is not yet measured in the installed app.

<!-- comment 2026-12-30T14:36:56.506Z -->

Pull request #861 opened: [Improve] Parse projects.yaml once and save records without a disk wait https://github.com/naeemba/dashboard/pull/861

<!-- comment 2026-12-30T14:59:00.193Z -->

Pull request #861 merged: [Improve] Parse projects.yaml once and save records without a disk wait https://github.com/naeemba/dashboard/pull/861
