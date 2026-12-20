---
id: c423e195-d941-4f36-9a2a-87ffebf7a32d
title: host:connect answers { refused } or { joined }
column: Done
order: 385
priority: medium
parent: null
branch: host-connect-answers-refused-or-joined
pullRequest: 465
createdAt: 2026-11-28T21:36:38.789Z
updatedAt: 2026-11-29T01:56:35.317Z
finishedAt: 2026-11-29T01:56:35.317Z
---

Whole-app review 2026-11-29.
Problem: the host:connect handler (remote-ipc.ts:42, 75-87) is typed `Promise<string>` and answers `failureText(error)` for a refused or failed join and `''` both for success and for a connect overtaken by a newer one. bridge.ts:143 documents this. connectAtLaunch (remote-ipc.ts:130-131) reads `if (refusal) hold(String(refusal))`, connect-flow.ts:67-69 `if (refusal !== '')`. Every other refusing handler answers `{ refused }` checked with isRefused. Dates from the original plan (docs/superpowers/plans/2026-10-28-remote-host.md:1645); no decision chose it.
What happens: an overtaken connect answers '' like a success, so connect-flow saves its target over the newer join's, and the settings point at the host you did not end up on. A caller written the usual way, `isRefused(await bridge.connectHost(...))`, would read a wrong token as joined and save it.
Root fix: answer `{ refused: failureText(error) }` for a failed join, `{ joined: true }` for success and `{ joined: false }` for overtaken. Type bridge.connectHost the same way; connect-flow.ts and connectAtLaunch check isRefused; connect-flow saves settings only when joined is true.
Deleted: the empty-string convention and its bridge.ts comment.
Guard: if connect-flow's decision is a module, test that it saves only on `{ joined: true }`; otherwise extract that check into one with a test.
Files: src/main/remote-host/remote-ipc.ts, src/shared/app/bridge.ts, src/renderer/remote-host/connect-flow.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:19:07.807Z -->

Pull request #465 opened: host:connect answers { refused } or { joined } https://github.com/naeemba/dashboard/pull/465

<!-- comment 2026-11-29T01:55:41.881Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 2 findings in 9bae9e12: an overtaken connect that fails answers { joined: false }, and a test pins that the launch join holds nothing when overtaken. Round 2 re-review: 0 open. CI passed on the head commit.

<!-- comment 2026-11-29T01:56:35.286Z -->

Pull request #465 merged: host:connect answers { refused } or { joined } https://github.com/naeemba/dashboard/pull/465
