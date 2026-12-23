---
id: 3f4d878c-b319-4cd1-82a1-7830d5103df6
title: "Research (v3): what we have, every feature of the app and today's architecture"
column: Done
order: 750
priority: high
milestone: v3/alpha
parent: null
branch: research-v3-what-we-have-every-feature-of-t
pullRequest: 745
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-23T20:10:53.802Z
updatedAt: 2026-12-23T20:39:13.476Z
finishedAt: 2026-12-23T20:39:13.476Z
---

Research only, no code changes. The owner is rethinking the architecture for v3 and first wants one clear picture of everything the app does today. This is not a rewrite plan: list what exists, and leave what to do about it to the owner. The companion card lists what we want to add.

Deliver `docs/research/v3-what-we-have.md`:

1. **Features, grouped by area**, one table row each: what a person can do with it, in plain words; how they reach it (screen, key, command, MCP tool or automatic); the main source folder; and an empty "keep / change / drop" column for the owner to fill in. Cover every area: projects, board, worker panes and queue, Claude screens, terminals, manager and its pages, browser, drawer, notes, nvim, settings and themes, keys and help, jobs, usage and budget, updates and releases, remote host, markets, hooks and guards, skills, the `dashboard` and `board` commands, the MCP server.
2. **How to be complete:** start from the lists the code already holds and account for every entry in each: `ACTIONS`, `PROJECT_MODES`, the settings rows, the commands' usage and the MCP tools, the skills, the hooks, the feature docs index. Say at the end which lists you checked and how many entries each had, with any entry that fits no feature.
3. **Today's architecture, one page:** the processes, what each owns, how they talk, where state is kept (files and window storage), and which outside programs the app depends on.
4. **What looks doubtful:** features that overlap, that nothing points to, or that cost a lot of code for what they do, with the evidence. Observations only, no verdicts.

Write it for someone reading it top to bottom to make decisions: short rows, no file dumps. Cite a file or doc for each claim that is not obvious.

<!-- comment 2026-12-23T20:23:12.032Z -->

Pull request #745 opened: List every feature and today's architecture, for the v3 decisions https://github.com/naeemba/dashboard/pull/745

<!-- comment 2026-12-23T20:38:30.094Z -->

Converged, ready to merge: PR #745. One review round found 10 small gaps in the document (9 low, 1 nit); all 10 fixed, none rejected, and the final check accepted all 10 commits. CI passed on the head commit. Nothing open.

<!-- comment 2026-12-23T20:39:13.384Z -->

Pull request #745 merged: List every feature and today's architecture, for the v3 decisions https://github.com/naeemba/dashboard/pull/745
