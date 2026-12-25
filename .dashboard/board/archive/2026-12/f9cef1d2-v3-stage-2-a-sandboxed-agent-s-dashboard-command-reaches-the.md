---
id: f9cef1d2-608b-4b99-bcf9-d475d8c8ec27
title: "v3 stage 2: a sandboxed agent's dashboard command reaches the running app"
column: Done
order: 777
priority: high
milestone: v3
parent: null
branch: v3-stage-2-a-sandboxed-agent-s-dashboard-co
pullRequest: 777
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-25T09:43:50.104Z
updatedAt: 2026-12-25T13:15:07.457Z
finishedAt: 2026-12-25T13:14:48.968Z
---

Found while building stage 2.8 (a5a58919). An agent of the new runner cannot reach the app: the sandbox hides the app's socket, and nothing replaces it. So pane, browser, job, message and feedback fail for it, and main or the manager on the runner cannot start a worker.

Part 2 of docs/research/v3-plan-details.md has the way: the machine's loopback address, with a secret made for each session. The sandbox already takes the address (appAddress in sandbox-request.ts) and nothing sets it.

- The secret says which session asks, and what it may do. pane start must not be a way out of the sandbox: today it starts a Claude with the person's full rights.
- Then set REACHES_APP in src/main/runner/agent-launch.ts, which turns on the parts and guides about workers, browser, jobs and messages. They are written, and nobody has followed them yet: try each command from inside the sandbox.
- A worker can then also write to its card, and its report can go to its main.

<!-- comment 2026-12-25T09:50:02.555Z -->

Found in 2.8's review, for the same work. (1) The sandbox hides settings.json, so a command run in it falls back to default feature switches: with the board turned off its guide goes, but `board add` still works. Hand the resolved switches over in the environment and let loadFeatureSwitches prefer them. (2) The agent runs the command from the build folder, as the kept copy in userData is hidden: a rebuild while an agent works changes the file under it. Show the kept commands folder read-only in the sandbox. (3) Tell a worker its last message reaches main only once something delivers it.

<!-- comment 2026-12-25T09:54:06.908Z -->

Needed before the first alpha: without it, main on the new runner cannot start a worker. Working rules: main is v3; do not touch 2.x. A worker started from inside the sandbox runs through the new runner in the sandbox, never with the person's full rights. Pick where there is a sensible answer and list the picks. Test in a separate copy of the app with its own folders and stand-in agents, never the person's records or sign-in. One vitest run at a time, subagents run no tests. Commit and push often: the week's usage may run out during the work.

<!-- comment 2026-12-25T11:47:07.644Z -->

Pull request #777 opened: A sandboxed agent's dashboard command reaches the running app https://github.com/naeemba/dashboard/pull/777

<!-- comment 2026-12-25T12:21:07.971Z -->

The person decided, for #777 before it lands: a review the person starts by hand works on a branch that a sandboxed agent worked on, as for any other worker. Automatic reviews of such branches stay off, and the app says so with how to start one by hand. An agent of the runner must not be able to start that review itself. Docs, help and tests follow.

<!-- comment 2026-12-25T12:41:48.514Z -->

Review of #777 converged, ready to merge. 3 rounds, 16 findings addressed, none rejected, nothing open. CI passed on b71528691, which has main merged in. One fix came after the loop and no round reviewed it: 4078f4a14 drops a worker's asking agent when another project's main takes the worker over, so its reports no longer reach an unrelated agent.

<!-- comment 2026-12-25T13:03:21.157Z -->

The person's decision on reviews is in (aa5cb7ef5, c175e0b18, e723ab1e8, 336185f74). A review the person starts by hand works on a branch a sandboxed agent worked on. The app starts none there by itself, and says so to main and on the card with how to start it. An agent of the runner is refused board review, board ship and a move into Ship or Review. The re-review found 2 high, 5 medium and 4 low, all fixed; one medium out of scope is issue #779 with a card. pnpm check: 8344 passed. The sandbox try passed on the final code. Not tried in the app: a review started by hand, which needs a real pull request; tests cover it. Not merged.

<!-- comment 2026-12-25T13:08:08.497Z -->

Four more findings from an automated security review of the fixes are fixed in 6def705c2: mainly, no sandboxed agent can be put on a branch whose review is queued or starting. pnpm check: 8347 passed. The sandbox try passed again on that commit.

<!-- comment 2026-12-25T13:14:48.878Z -->

Pull request #777 merged: A sandboxed agent's dashboard command reaches the running app https://github.com/naeemba/dashboard/pull/777

<!-- comment 2026-12-25T13:15:07.312Z -->

Pull request #777 merged: A sandboxed agent's dashboard command reaches the running app https://github.com/naeemba/dashboard/pull/777
