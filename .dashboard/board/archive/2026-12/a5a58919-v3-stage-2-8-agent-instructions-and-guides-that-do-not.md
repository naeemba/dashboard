---
id: a5a58919-4027-4583-b732-a49347f8f58b
title: "v3 stage 2.8: agent instructions and guides that do not assume Claude"
column: Done
order: 771
priority: high
milestone: v3
parent: null
branch: v3-stage-2-8-agent-instructions-and-guides
pullRequest: 771
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-25T09:32:37.770Z
updatedAt: 2026-12-25T10:34:32.692Z
finishedAt: 2026-12-25T10:34:32.692Z
---

Goal: any agent, as main, manager or worker, gets instructions and guides it can follow. Part of stage 2 in docs/research/v3-plan-details.md (neutral instructions, guides).

Read first: docs/agents/README.md, and What an agent can do and Profiles and rules in the plan details.

- What the app tells an agent names the app's own commands and abilities, never a tool, skill, hook or slash command only Claude has. No built-in workflow and no mention of /pr-loop.
- Main, manager and worker each get their own text, built from one source, with a part left out when the agent lacks the ability it is about.
- Guides the agent can read on demand through the dashboard command, so they work on every agent.
- Only for agents started through the new runner. Today's Claude connection keeps its present instructions.
- Nothing is written to ~/.claude.

Tests: the text for each role holds no Claude-only name, and a missing ability removes its part.

Working rules: main is v3 now; do not touch the 2.x branch. Pick where there is a sensible answer and list the picks in the pull request; stop only if the card turns out wrong. Docs in the same pull request. Test only in throwaway repositories and a separate copy of the app with its own folders, never the person's records, and never copy their sign-in. One vitest run at a time, subagents run no tests. The disk has under 5 GB free: clean up.

<!-- comment 2026-12-25T09:54:05.679Z -->

Pull request #771 opened: agents: instructions and guides that any agent can follow https://github.com/naeemba/dashboard/pull/771

<!-- comment 2026-12-25T10:32:44.355Z -->

Converged, ready to merge. #771: 3 review rounds, 10 findings fixed, none rejected or open. CI passed on the head commit 3d1c245dd.

<!-- comment 2026-12-25T10:34:32.085Z -->

Pull request #771 merged: agents: instructions and guides that any agent can follow https://github.com/naeemba/dashboard/pull/771
