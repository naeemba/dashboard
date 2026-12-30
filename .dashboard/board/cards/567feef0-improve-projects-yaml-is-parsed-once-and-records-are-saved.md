---
id: 567feef0-959b-46d3-9798-29c543d551ad
title: "[Improve] projects.yaml is parsed once, and records are saved without waiting for the disk"
column: Ship
order: 4
priority: high
milestone: v3
parent: null
branch: improve-projects-yaml-is-parsed-once-and-re
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-30T14:28:56.380Z
updatedAt: 2026-12-30T14:30:22.155Z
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
