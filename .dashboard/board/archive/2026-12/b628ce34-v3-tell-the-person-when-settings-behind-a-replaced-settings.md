---
id: b628ce34-323e-4ae1-ac0c-8eb9515cff20
title: "v3: tell the person when settings behind a replaced settings link change later"
column: Done
order: 770
priority: high
milestone: v3
parent: null
branch: v3-tell-the-person-when-settings-behind-a-r
pullRequest: 770
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T06:46:23.614Z
updatedAt: 2026-12-25T10:24:10.316Z
finishedAt: 2026-12-25T10:24:10.316Z
---

Found in the last review of #767, open as three threads there; the two medium ones are in Known gaps in docs/sandbox/README.md. To be closed before agents run in the sandbox by default.

- Medium: an agent commits `.claude -> .` and the person is told once. If it later writes `settings.json` in the project top folder, nothing is told. The same for links into git's folder or outside the project.
- Medium: the same when `.claude` becomes a folder with another link inside it.
- Low: when such a link leads to a very large folder, each look pauses all agents: 80 to 350 ms for 33,000 files.

Likely fix: each agent's recipe names the settings files it reads inside its folder, and the look follows each one to its end. That closes both medium cases inside the project and the slow look, but not links that lead outside the project.

Settled by the person: a link that a commit replaced is left as it is and told, never put back. Only the telling changes here.

Working rules: main is v3 now; do not touch the 2.x branch. Pick where there is a sensible answer and list the picks in the pull request. Docs in the same pull request. Test only in throwaway repositories. One vitest run at a time, subagents run no tests. The disk has about 3 GB free: clean up. The week's usage may run out during the work: commit and push often, so it can go on later.

<!-- comment 2026-12-25T09:51:10.596Z -->

Pull request #770 opened: Tell of a change to the settings behind a replaced settings link https://github.com/naeemba/dashboard/pull/770

<!-- comment 2026-12-25T09:51:53.870Z -->

For #770 before it lands: measure the pause again on the final code with the 33,000 files, and put the number in the pull request. The under 2 ms was from before the last rewrite of the folder walk.

<!-- comment 2026-12-25T10:21:58.434Z -->

Review of #770 converged, ready to merge: 3 rounds, 12 findings fixed, 0 rejected, nothing open, CI passed on the head commit d4012e1cd. Still not told, listed in Known gaps in docs/sandbox/README.md: a change in a file the recipe does not name (a script settings.json runs), in a closed or too large folder (the notice says so), and behind a link that was already inside a settings folder when the agent started.

<!-- comment 2026-12-25T10:24:09.775Z -->

Pull request #770 merged: Tell of a change to the settings behind a replaced settings link https://github.com/naeemba/dashboard/pull/770
