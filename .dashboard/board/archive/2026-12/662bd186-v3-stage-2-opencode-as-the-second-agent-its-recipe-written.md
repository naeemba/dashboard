---
id: 662bd186-82de-4729-acf0-424230b10e10
title: "v3 stage 2: OpenCode as the second agent, its recipe written from real runs"
column: Done
order: 780
priority: high
milestone: v3
parent: null
branch: v3-stage-2-opencode-as-the-second-agent-its
pullRequest: 782
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T16:45:54.387Z
updatedAt: 2026-12-25T18:22:20.686Z
finishedAt: 2026-12-25T18:22:15.572Z
---

The second agent in the app after Claude, so that the agent picker (bc2243d9) has something to pick and the runner has met a real agent that is not Claude.

- A recipe for OpenCode (`opencode acp`), written from runs, not from its documentation (agents-decision-3): the folders it needs, its closed settings files (those that can hold commands, plugins or MCP servers, in the home folder and in the project), how it is signed in, how it says it is not, and what it can and cannot do.
- Tried in the sandbox: a chat, a second message during a turn, a stop, a permission request at each level, a worker that reports to main, a restart, being refused a write outside, and its own settings being read-only.
- The app only ever starts OpenCode's own unmodified program and leaves sign-in to it. It never reads, copies, stores or forwards a key or token of the person's. Write this down as a hard rule for every recipe, Claude's too, in docs/agents.
- Where nothing says which agent to use, Claude stays first on a machine that has both.

OpenCode 1.19.6 is on this machine with an OpenAI API key, billed by use. The owner of this machine agreed to a few small test messages with it: pick a cheap model, keep them short, run no long turns, and use the installed sign-in in place, never copied. Use the scripted stand-in for everything it can show. If the sign-in cannot be used in place from a test copy with its own HOME, do not work around it: say so and report what is left untried.

Working rules: main is v3; do not touch 2.x. Pick where there is a sensible answer and list the picks in the pull request; stop only if the card turns out wrong. Docs in the same pull request. Test only in throwaway repositories and a separate copy of the app with its own folders, never the person's records. One vitest run at a time, subagents run no tests. The disk has about 11 GB free: clean up.

<!-- comment 2026-12-25T17:22:13.466Z -->

Pull request #782 opened: Add OpenCode as the second agent https://github.com/naeemba/dashboard/pull/782

<!-- comment 2026-12-25T18:03:36.678Z -->

Review loop on #782 converged after 3 rounds: 9 findings fixed, 0 rejected, none open. CI passed on the head commit. Ready to merge. One design change from the review (5bb211f71): with Claude missing or at its limit and no profile written, a start is refused instead of falling to OpenCode; OpenCode needs a profile that names a model.

<!-- comment 2026-12-25T18:22:15.355Z -->

Pull request #782 merged: Add OpenCode as the second agent https://github.com/naeemba/dashboard/pull/782

<!-- comment 2026-12-25T18:22:20.587Z -->

Pull request #782 merged: Add OpenCode as the second agent https://github.com/naeemba/dashboard/pull/782
