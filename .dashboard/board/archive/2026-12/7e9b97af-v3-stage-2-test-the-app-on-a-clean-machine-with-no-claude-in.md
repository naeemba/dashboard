---
id: 7e9b97af-24ca-4371-988f-baa6311f6141
title: "v3 stage 2: test the app on a clean machine with no Claude, in CI"
column: Done
order: 809
priority: high
milestone: v3
parent: null
branch: v3-stage-2-test-the-app-on-a-clean-machine
pullRequest: 815
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-25T09:32:53.844Z
updatedAt: 2026-12-26T23:16:59.866Z
finishedAt: 2026-12-26T23:16:11.296Z
---

After the session screen and the first launch without Claude. A clean machine image with no Claude installed, in CI, with a scripted stand-in agent for ACP v1 and for v2: install, first launch, a chat, a worker, quit and reopen. Nothing is written to ~/.claude. See stage 2 in docs/research/v3-plan-details.md.

Working rules: main is v3 now; do not touch the 2.x branch. Pick where there is a sensible answer and list the picks in the pull request; stop only if the card turns out wrong. Docs in the same pull request. Test only in throwaway repositories and a separate copy of the app with its own folders, never the person's records, and never copy their sign-in. One vitest run at a time, subagents run no tests. The disk has under 5 GB free: clean up.

<!-- comment 2026-12-25T21:46:53.376Z -->

Also here, from #789, which ran against stand-ins only: a sandboxed agent clones one real private repository from GitHub, and fetches in it. The sign-in stays the person's own on their machine and is never copied into the container: run this one part on the machine itself, from a separate copy of the app, reading only, and say so if it cannot be done that way.

<!-- comment 2026-12-26T15:55:04.052Z -->

Pull request #815 opened: Test the app on a clean machine with no Claude, in CI https://github.com/naeemba/dashboard/pull/815

<!-- comment 2026-12-26T16:08:15.285Z -->

The private repository from #789 is done: from a separate copy of the app on this machine, reading only, main in the sandbox cloned one over ssh and fetched in it. Plain ssh in the same sandbox was denied, so the sign-in stayed outside. Copy and clone deleted. The rest is in pull request 815.

<!-- comment 2026-12-26T16:50:38.058Z -->

Pull request 815 converged, ready to merge: 3 review rounds, 9 findings fixed, none rejected, none open. CI is green on the head commit ad4481828, with no conflict. One behaviour the review added: the skills and the board guard are also written to ~/.claude just before the app starts a Claude session, even with no such folder yet; other agents never cause that write.

<!-- comment 2026-12-26T23:16:11.095Z -->

Pull request #815 merged: Test the app on a clean machine with no Claude, in CI https://github.com/naeemba/dashboard/pull/815

<!-- comment 2026-12-26T23:16:59.772Z -->

Pull request #815 merged: Test the app on a clean machine with no Claude, in CI https://github.com/naeemba/dashboard/pull/815
