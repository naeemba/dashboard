---
id: ec2a39a0-ae1f-47a0-9994-c63c312e8b01
title: "Research (v3): a workflow per board column, so an agent picks up a card when it enters QA, review and so on"
column: Cancelled
order: 51
priority: high
milestone: v3
parent: null
createdAt: 2026-12-10T17:19:59.551Z
updatedAt: 2026-12-29T11:55:09.262Z
finishedAt: 2026-12-29T11:55:09.262Z
---

Research only: no code changes. Part of the next major version, with agent runtimes research and feature toggles 4b19fc41.

Today the flow is hard-wired: Ship makes a worktree and a worker, the PR moves the card to Review, /pr-loop reviews, a merge moves it to Done. Instead: columns are defined per board (custom columns are already supported, docs/board/README.md), and each column can carry a workflow. When a card enters a column with a workflow, an agent running that workflow picks it up. Example: a card enters QA, a QA agent tests it and approves (moves it on) or rejects (moves it back with a comment saying why).

Deliver a report in docs/research/:
1. Today's flow, mapped: every column, move, hook and automatic step (Ship, worktree, Doing, Review by PR, /pr-loop, Done by merge, Cancelled), and which would become a workflow.
2. The workflow definition: where it lives (a file per project in .dashboard/?), what it names (a prompt or skill, a model/runtime, the worktree it needs, where approval moves the card, where rejection does, a retry limit), and how a person edits it keyboard-first.
3. Outcomes: approve, reject and needs-a-person, written back as a card move and a comment; what stops a reject loop (QA rejects, dev fixes, QA rejects forever).
4. Mechanics: worker cap and queue, one agent per card per column, a card moved by hand mid-workflow, the app restarting mid-workflow, two columns' workflows wanting the same worktree, a column with no workflow.
5. Prior art, with a link per claim: Vercel Board (docs/research/vercel-board-comparison.md), GitHub Projects workflows, Linear/Jira automation, and any agent kanban tools.
6. How the current /pr-loop and ship become the default workflows, so today's behaviour is one configuration of the new model. How it fits the agent-runtime interface (a workflow names a runtime).
7. The flaws and a staged plan with sizes.

Note: on 2026-11-01 role agents (QA/designer personas) and a /ship pipeline were dropped; this one was asked for by the user on 2026-12-10. Say how column workflows avoid what made those not worth it: handoffs that add wait without speeding dispatch.

<!-- comment 2026-12-29T11:54:58.487Z -->

Replaced by the approved spec docs/board/column-workflows-spec.md and its 13 cards under the milestone v3/column workflows, starting with 567026ff.
