---
id: ef06909b-404c-4d63-bf85-4f415ac6a119
title: "v3 stage 2.1: talk to any ACP agent, versions 1 and 2, in one shared message format"
column: Done
order: 762
priority: high
milestone: v3
parent: null
branch: v3-stage-2-1-talk-to-any-acp-agent-versions
pullRequest: 760
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-24T22:59:06.315Z
updatedAt: 2026-12-25T01:24:46.292Z
finishedAt: 2026-12-25T01:19:57.345Z
---

Goal: the app can talk to any ACP agent and gets one shared message format back. This is the base for running the app with no Claude at all.

- The shared format of part 4, with what the trial added (terminal, cursor, quota per account, session details), as types in src/shared. Unknown kinds are kept, not dropped. Our own order number and time are added.
- One connection module over ACP. It asks for version 2 and takes 1 when the agent answers 1. Both are translated into the shared format. Version 2 is a preview and changes, so its kit sits behind this one module, at a pinned version.
- Start a session, prompt, stream, cancel, answer a permission or a form, resume with replay, close. What an agent can do is read from what it declares, as abilities. A message during a turn is held when the agent cannot take it.
- A recipe is data: how to find and start the agent, sign-in, tested version, folders it writes, closed files, variables, how to turn off its inner fence. Write the type and Claude's recipe, which is the only one proven. Do not write recipes from documentation alone for the others.
- A scripted stand-in agent, one for each version, started as a real child process over stdio. The tests run on it and need no agent and no sign-in. It is also what CI uses later.
- Draw attention to what the trial found: a running command says pending, a cut command is replayed as failed, replay_complete ends the history.

Tests: both versions through the same cases, an unknown kind, an agent that dies during a turn, one that answers rubbish. Then one real run with Claude in a throwaway folder, reported in the pull request.

Read first: docs/research/v3-plan.md, docs/research/v3-trial.md, and parts 2, 4, 5 and 10 of docs/research/v3-plan-details.md. main is v3 now; do not touch the 2.x branch. The trial code and its recorded results are in ~/.cache/v3-trial (tool/ and evidence/): a throwaway to learn from, not to copy whole. It may hold private paths: nothing from it goes into the repository unread.

Working rules: the person is asleep, so do not stop for a question that has a sensible answer: pick, and list the pick in the pull request. Stop only if the card turns out wrong. Core reads abilities, never an agent name: names live in recipes and connection modules only. The code is not wired to the app yet; the runner card does that. So export only what the tests use now, and import nothing from Electron. Docs go in a new feature folder in the same pull request. Never test against the real userData, ~/.dashboard or ~/.claude settings, and never push to a real remote.

<!-- comment 2026-12-24T23:46:51.769Z -->

Pull request #760 opened: agents: talk to any ACP agent, versions 1 and 2, in one message format https://github.com/naeemba/dashboard/pull/760

<!-- comment 2026-12-24T23:50:33.750Z -->

Pull request #760 opened: agents: talk to any ACP agent, versions 1 and 2, in one message format https://github.com/naeemba/dashboard/pull/760

<!-- comment 2026-12-25T01:18:46.298Z -->

Review loop on #760 converged, ready to merge: 6 rounds, 34 findings fixed, 0 rejected, CI green on the head commit 06c5708c6. The last 3 low fixes passed a final check but no full re-review. The loop reported no new real run with Claude after its changes to agent-connection.ts.

<!-- comment 2026-12-25T01:19:57.196Z -->

Pull request #760 merged: agents: talk to any ACP agent, versions 1 and 2, in one message format https://github.com/naeemba/dashboard/pull/760

<!-- comment 2026-12-25T01:24:46.219Z -->

Pull request #760 merged: agents: talk to any ACP agent, versions 1 and 2, in one message format https://github.com/naeemba/dashboard/pull/760
