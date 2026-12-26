---
id: c04eba6c-c934-4e1f-80bf-351401da1ff0
title: "v3 stage 2: a project's main, the workers it dispatches and the manager run on the chosen agent"
column: Review
order: 22
priority: high
milestone: v3
parent: null
branch: v3-stage-2-a-project-s-main-the-workers-it
pullRequest: 812
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-25T23:10:11.115Z
updatedAt: 2026-12-26T13:20:42.863Z
---

Today the agent chosen in settings reaches only the agents New Agent opens and their workers. A project's main, the workers it dispatches or ships, and the manager always start a Claude screen (src/main/actions/session/start.ts, src/main/actions/pane/dispatch.ts). So on a machine with no Claude, a project's main pane and the manager do not work.

The plan has all three on any agent in stage 2 (docs/research/v3-plan-details.md, stage 2), with today's Claude connection staying beside it until stage 3.

Done when:
- with an agent other than Claude chosen and no Claude on the machine, opening a project starts that agent as its main, and the manager runs on it too;
- a worker that main dispatches, or a card it ships, runs on the chosen agent, in its worktree and sandbox, and its report reaches main;
- main has the wider sandbox and the manager its own, from the roles already in src/main/agents/instructions/agent-instructions.ts;
- each comes back after a restart of the app;
- someone whose Claude screens work today sees no change;
- the welcome screen's agent step no longer says the choice leaves these out.

The clean-machine test (7e9b97af) should cover it, so it comes before that card.

<!-- comment 2026-12-26T13:20:42.733Z -->

Pull request #812 opened: Main, its workers and the manager run on the chosen agent https://github.com/naeemba/dashboard/pull/812
