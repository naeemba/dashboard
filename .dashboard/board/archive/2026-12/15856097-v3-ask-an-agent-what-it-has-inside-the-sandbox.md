---
id: 15856097-fd93-401b-9ef0-043e2a697cb5
title: "v3: ask an agent what it has inside the sandbox"
column: Done
order: 783
priority: high
milestone: v3
parent: null
branch: v3-ask-an-agent-what-it-has-inside-the-sand
pullRequest: 785
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T17:22:33.137Z
updatedAt: 2026-12-25T19:15:19.308Z
finishedAt: 2026-12-25T19:15:15.351Z
---

Found with #782. OpenCode's sign-in file can hold an entry that makes OpenCode run a command at its next start, and an agent in the sandbox can write that file. The app starts OpenCode outside the sandbox when it asks which models and sign-ins it has, so the app itself would run that command with the person's full rights.

- Ask every agent what it has from inside the sandbox, Claude too.
- Look at whether the entry that runs a command can be told or closed without breaking the sign-in's own renewal. The person's own next start of OpenCode in a terminal stays open otherwise: say so in Known gaps.

Before the first alpha.

<!-- comment 2026-12-25T18:40:15.705Z -->

Pull request #785 opened: Ask an agent what it has inside the sandbox https://github.com/naeemba/dashboard/pull/785

<!-- comment 2026-12-25T18:40:19.612Z -->

Pull request #785 opened: Ask an agent what it has inside the sandbox https://github.com/naeemba/dashboard/pull/785

<!-- comment 2026-12-25T19:14:07.928Z -->

Review of #785 converged, ready to merge. 2 rounds, 5 findings fixed, none rejected, nothing open; CI passed on 756d0a49b. The last two low fixes had a final check, not a full re-review. Not run for real with Claude: claude-agent-acp is not installed here.

<!-- comment 2026-12-25T19:15:15.151Z -->

Pull request #785 merged: Ask an agent what it has inside the sandbox https://github.com/naeemba/dashboard/pull/785

<!-- comment 2026-12-25T19:15:19.208Z -->

Pull request #785 merged: Ask an agent what it has inside the sandbox https://github.com/naeemba/dashboard/pull/785
