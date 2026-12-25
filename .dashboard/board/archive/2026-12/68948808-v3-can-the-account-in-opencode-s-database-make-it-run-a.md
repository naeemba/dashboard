---
id: 68948808-6d14-4829-a16c-837bf9e4f11c
title: "v3: can the account in OpenCode's database make it run a command, as its sign-in file can"
column: Done
order: 784
priority: medium
milestone: v3
parent: null
branch: v3-can-the-account-in-opencode-s-database-m
pullRequest: 787
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T19:14:41.587Z
updatedAt: 2026-12-25T21:36:40.642Z
finishedAt: 2026-12-25T21:36:28.682Z
---

Left untried by #785, and in Known gaps of docs/sandbox/README.md. Try it with a planted account in a throwaway home, never the person's own. Since #785 the app asks agents what they have inside the sandbox, so what is left is the person's own next start of OpenCode in a terminal. If it works, say so in Known gaps and look for a way to close it that does not have the app read a sign-in (agents-rule-4). Before the first alpha.

<!-- comment 2026-12-25T20:44:05.738Z -->

From main-dashboard: 'it cannot be closed' is not shown for the database. OpenCode 1.19.6 reads OPENCODE_DB (an absolute path, or a name in its data folder; seen in its program). The recipe could give the app's agents a database of their own that way, with the person's opencode.db closed to them (it, and its -wal and -shm), and the sign-in file stays usable as today. Nothing is read or copied (agents-rule-4). Try it with the planted account in a throwaway home: the person's next start must no longer run the command, a chat must still work and resume after a restart, and no agent of the app may plant it for another one's start outside. Two costs to check and write down: a sign-in kept as an account in the person's database is not seen by the app's agents, and the app's chats are not in the person's own session list. If it works, do it in this pull request, with the recipe, its tests and the docs; Known gaps then names only the sign-in file. If it does not, say why there. The pull request is not merged until this is settled.

<!-- comment 2026-12-25T20:44:31.378Z -->

Pull request #787 opened: docs(sandbox): confirm OpenCode's database account is a way out, like its sign-in file https://github.com/naeemba/dashboard/pull/787

<!-- comment 2026-12-25T21:35:35.285Z -->

Review of #787 converged, ready to merge. 1 round, 2 low findings, both fixed in docs only (b3045af74, c6509d5a5); CI passed on c6509d5a5. Known limit, now in Known gaps: the hold covers opencode.db only, so the door stays open for an OpenCode build on a non-release channel (opencode-<channel>.db) or a person's own OPENCODE_DB in the data folder. The 2026-12-26 line in docs/sandbox/history.md still says Known gaps names only the sign-in file, which is no longer exact.

<!-- comment 2026-12-25T21:36:28.240Z -->

Pull request #787 merged: sandbox: close OpenCode's database-account escape with its own OPENCODE_DB https://github.com/naeemba/dashboard/pull/787

<!-- comment 2026-12-25T21:36:40.549Z -->

Pull request #787 merged: sandbox: close OpenCode's database-account escape with its own OPENCODE_DB https://github.com/naeemba/dashboard/pull/787
