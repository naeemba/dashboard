---
id: 279e894f-f9b0-4a4b-9f9d-023de43763e2
title: "v3 stage 2.5: sandboxed agents push and open pull requests through the app, with no question"
column: Done
order: 768
priority: high
milestone: v3
parent: null
branch: v3-stage-2-5-sandboxed-agents-push-and-open
pullRequest: 768
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-25T01:16:32.907Z
updatedAt: 2026-12-25T07:28:59.574Z
finishedAt: 2026-12-25T07:23:01.337Z
---

Goal: an agent in the sandbox pushes and opens pull requests freely, with no question ever, while the keys stay hidden. The person decided this on 2026-12-25; do not add an approval.

Read first: point 9 of part 13 and part 5 in docs/research/v3-plan-details.md, rule 7 in docs/research/v3-trial.md, docs/sandbox.

- The git helper on the agent's path hands a push to the app. The app runs the project's push hook inside the sandbox, unless the agent passed --no-verify, then pushes from outside with hooks off. SSH and HTTPS both. The agent sees git's own output and exit code.
- Outside, only the push the agent asked for is run, built from its branch, remote and known options, never the agent's own command line. The remote's address comes from the project's closed config.
- Pull requests and the other gh commands agents use daily (create, view, checks, comment, edit) go the same way, and the command never prints a token. Take stock of what workers run in the logs of this project's docs and skills first. A gh command that would print the sign-in or run a program is refused with the reason.
- An update that changes a closed file (.claude, .mcp.json) is handed over as rule 7 says: the app shows the lines and asks. That question stays, the person agreed to it, and its switch can turn it off.
- With the pushing switch off, a push is refused with one line.

Working rules: main is v3 now; do not touch the 2.x branch. The person is asleep, so pick where there is a sensible answer and list the picks in the pull request. Stop only if the card turns out wrong. Docs in the same pull request. Test only in throwaway repositories with local bare remotes and a separate copy of the app with its own folders; never push to a real remote. Never more than one vitest run at a time, and subagents run no tests. The disk has about 5 GB free: clean up.

<!-- comment 2026-12-25T05:13:36.561Z -->

Main's pick: a worker's own 'gh pr merge' stays refused at first, main merges. But every limit has a switch (the person's rule), so this one gets a switch too, beside pushing. Add it in #768 after the review loop.

<!-- comment 2026-12-25T05:13:56.967Z -->

Pull request #768 opened: Sandboxed agents push and use gh through the app, with the keys hidden https://github.com/naeemba/dashboard/pull/768

<!-- comment 2026-12-25T05:28:57.371Z -->

Pull request #768 opened: Sandboxed agents push and use gh through the app, with the keys hidden https://github.com/naeemba/dashboard/pull/768

<!-- comment 2026-12-25T06:56:29.414Z -->

Review of #768 done: the loop hit its limit of 6 rounds with all 15 findings fixed and no thread open. CI is green on c2ac791af and it merges cleanly. After the loop, 4 commits fixed two holes in closed-file updates (a '..' name that made the app write outside the project folder, and a branch moved after the person's yes) and their notices. No review round has read those 4 commits. Still open before merge: the switch for a worker's own gh pr merge from comment #1. It is not in the pull request yet.

<!-- comment 2026-12-25T06:57:06.022Z -->

Loop on #768 ended at its 6-round limit, 15 findings fixed, CI green on c2ac791af. Before landing: the worker adds the switch for a worker merging its own pull request (first value: refused), then one re-review of round 6's fixes, the four later commits and the switch.

<!-- comment 2026-12-25T07:21:19.389Z -->

Switch workerMerging added to #768 (first value: refused) and the one re-review is done: 19 new findings, 18 fixed, among them one high (an agent that ended during an update could leave closed files nobody saw). Open: one thread with six known limits, written in docs/sandbox. pnpm check passes on fd6a8ac2c. Not merged. The fixes from the re-review have had no review of their own.

<!-- comment 2026-12-25T07:23:01.195Z -->

Pull request #768 merged: Sandboxed agents push and use gh through the app, with the keys hidden https://github.com/naeemba/dashboard/pull/768

<!-- comment 2026-12-25T07:28:59.492Z -->

Pull request #768 merged: Sandboxed agents push and use gh through the app, with the keys hidden https://github.com/naeemba/dashboard/pull/768
